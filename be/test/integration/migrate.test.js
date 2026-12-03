// Kriteria selesai M1: pada database kosong, migrate + seed menghasilkan skema lengkap dan data makanan.
// Setiap tes memakai schema PostgreSQL sementara sebagai pengganti "database kosong".
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { listMigrations, migrate, seed, MIGRATIONS_DIR } from '../../src/db/migrator.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const schemas = []
const pools = []
const dirs = []

async function emptySchema() {
  const schema = `migrate_test_${randomUUID().replaceAll('-', '')}`
  await admin.query(`CREATE SCHEMA ${schema}`)
  schemas.push(schema)
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
  pools.push(pool)
  return { schema, pool }
}

async function migrationsDirWith(files) {
  const dir = await mkdtemp(join(tmpdir(), 'maumakan-migrations-'))
  dirs.push(dir)
  await cp(MIGRATIONS_DIR, dir, { recursive: true })
  for (const [name, sql] of Object.entries(files)) await writeFile(join(dir, name), sql)
  return dir
}

// Ringkasan skema yang bisa dibandingkan: kolom, constraint, dan indeks (tanpa nama schema).
async function describeSchema(schema) {
  const strip = (text) => text.replaceAll(`${schema}.`, '')
  const { rows: columns } = await admin.query(
    `SELECT table_name, column_name, data_type, character_maximum_length, is_nullable, column_default
     FROM information_schema.columns WHERE table_schema = $1 AND table_name <> 'schema_migrations'
     ORDER BY table_name, ordinal_position`, [schema])
  const { rows: constraints } = await admin.query(
    `SELECT t.relname AS table_name, c.conname, pg_get_constraintdef(c.oid) AS definition
     FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = $1 AND t.relname <> 'schema_migrations' ORDER BY 1, 2`, [schema])
  const { rows: indexes } = await admin.query(
    `SELECT tablename, indexname, indexdef FROM pg_indexes
     WHERE schemaname = $1 AND tablename <> 'schema_migrations' ORDER BY 1, 2`, [schema])
  return {
    columns,
    constraints: constraints.map((row) => ({ ...row, definition: strip(row.definition) })),
    indexes: indexes.map((row) => ({ ...row, indexdef: strip(row.indexdef) })),
  }
}

const recorded = async (pool) => (await pool.query('SELECT name FROM schema_migrations ORDER BY name')).rows.map(({ name }) => name)
const baseNames = ['000_base_schema.sql', '001_user_auth.sql', '002_google_places.sql']

after(async () => {
  await Promise.all(pools.map((pool) => pool.end()))
  for (const schema of schemas) await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
  await admin.end()
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

test('migrate on an empty database builds exactly the ERD schema and records each file', async () => {
  const migrated = await emptySchema()
  const reference = await emptySchema()
  const applied = await migrate(migrated.pool)
  assert.deepEqual(applied.slice(0, 3), baseNames)
  assert.deepEqual(await recorded(migrated.pool), applied)

  await reference.pool.query(await readFile(new URL('../../erd/mau_makan_apa_schema.sql', import.meta.url), 'utf8'))
  const actual = await describeSchema(migrated.schema)
  assert.deepEqual(actual, await describeSchema(reference.schema))

  const tables = new Set(actual.columns.map(({ table_name }) => table_name))
  for (const table of ['users', 'auth_sessions', 'foods', 'places', 'food_places', 'sessions', 'swipes', 'favorites', 'history']) {
    assert.ok(tables.has(table), `tabel ${table} ada`)
  }
  assert.equal(actual.indexes.filter(({ indexname }) => indexname.startsWith('idx_')).length, 9)

  assert.deepEqual(await migrate(migrated.pool), [], 'run kedua tidak menerapkan apa pun')
})

test('seed fills the food catalog with valid data and is safe to repeat', async () => {
  const { pool } = await emptySchema()
  await migrate(pool)
  assert.deepEqual(await seed(pool), ['foods.seed.sql'])
  const { rows } = await pool.query('SELECT name, category, food_type, mood_tags, price_min, price_max FROM foods')
  assert.ok(rows.length >= 30, `minimal 30 makanan, ada ${rows.length}`)
  const categories = ['nasi', 'mie', 'ayam', 'daging', 'seafood', 'berkuah', 'sayur', 'jajanan', 'dessert', 'minuman']
  const types = ['makanan_berat', 'cemilan', 'minuman', 'dessert']
  const moods = ['pedas', 'manis', 'gurih', 'berkuah', 'segar', 'crispy']
  for (const food of rows) {
    assert.ok(food.name.trim(), 'nama terisi')
    assert.ok(categories.includes(food.category), `${food.name}: kategori ${food.category}`)
    assert.ok(types.includes(food.food_type), `${food.name}: tipe ${food.food_type}`)
    assert.ok(food.mood_tags.length && food.mood_tags.every((mood) => moods.includes(mood)), `${food.name}: mood ${food.mood_tags}`)
    assert.ok(food.price_min > 0 && food.price_min <= food.price_max, `${food.name}: rentang harga`)
  }
  assert.equal(new Set(rows.map(({ name }) => name.toLowerCase())).size, rows.length, 'nama unik')

  await pool.query("UPDATE foods SET price_max = 99999 WHERE name = 'Bakso'")
  await seed(pool)
  const { rows: [again] } = await pool.query('SELECT count(*)::int AS count FROM foods')
  assert.equal(again.count, rows.length, 'seed ulang tidak menggandakan data')
  const { rows: [bakso] } = await pool.query("SELECT price_max FROM foods WHERE name = 'Bakso'")
  assert.equal(bakso.price_max, 99999, 'seed ulang tidak menimpa data yang sudah diubah')

  // Baris dari sebelum migrasi 006 (food_type kosong) diisi saat seed ulang; baris lain tidak disentuh.
  await pool.query("UPDATE foods SET food_type = NULL, mood_tags = '{}' WHERE name = 'Soto Ayam'")
  await pool.query("UPDATE foods SET mood_tags = '{segar}' WHERE name = 'Bakso'")
  await seed(pool)
  const { rows: [soto] } = await pool.query("SELECT food_type, mood_tags FROM foods WHERE name = 'Soto Ayam'")
  assert.deepEqual(soto, { food_type: 'makanan_berat', mood_tags: ['berkuah', 'segar'] })
  const { rows: [baksoAgain] } = await pool.query("SELECT mood_tags FROM foods WHERE name = 'Bakso'")
  assert.deepEqual(baksoAgain.mood_tags, ['segar'], 'baris yang sudah terisi tidak ditimpa')
})

test('a failing migration is rolled back and not recorded; the next run retries it', async () => {
  const { pool } = await emptySchema()
  const broken = await migrationsDirWith({
    '900_broken.sql': 'CREATE TABLE half_done (id INT);\nSELECT * FROM table_that_does_not_exist;',
  })
  await assert.rejects(migrate(pool, { dir: broken }), /900_broken\.sql gagal/)
  assert.deepEqual(await recorded(pool), (await listMigrations()).map(({ name }) => name), 'migrasi sebelum yang gagal tetap tercatat')
  const { rows: [table] } = await pool.query("SELECT to_regclass('half_done') AS found")
  assert.equal(table.found, null, 'perubahan migrasi gagal dibatalkan')

  const fixed = await migrationsDirWith({ '900_broken.sql': 'CREATE TABLE half_done (id INT);' })
  assert.deepEqual(await migrate(pool, { dir: fixed }), ['900_broken.sql'])
})

test('editing an applied migration or deleting its file is refused', async () => {
  const { pool } = await emptySchema()
  await migrate(pool)
  const edited = await migrationsDirWith({ '002_google_places.sql': '-- diubah\nSELECT 1;' })
  await assert.rejects(migrate(pool, { dir: edited }), /002_google_places\.sql sudah diterapkan lalu diubah/)

  const extra = await migrationsDirWith({ '900_extra.sql': 'SELECT 1;' })
  await migrate(pool, { dir: extra })
  await assert.rejects(migrate(pool), /900_extra\.sql tercatat .* filenya tidak ada/)
})

test('an existing schema without records must be baselined explicitly', async () => {
  const { pool } = await emptySchema()
  // Simulasi database lama yang dibuat manual setara migrasi 002 (tanpa catatan migrasi).
  for (const migration of (await listMigrations()).filter(({ number }) => number <= '002')) await pool.query(migration.sql)
  await assert.rejects(migrate(pool), /--baseline=002/)
  assert.deepEqual(await recorded(pool), [])

  await assert.rejects(migrate(pool, { baseline: '2' }), /tiga digit/)
  await assert.rejects(migrate(pool, { baseline: '777' }), /777 tidak ditemukan/)
  assert.deepEqual(await migrate(pool, { baseline: '002' }), (await listMigrations()).filter(({ number }) => number > '002').map(({ name }) => name))
  assert.deepEqual((await recorded(pool)).slice(0, 3), baseNames)
  await assert.rejects(migrate(pool, { baseline: '002' }), /belum punya catatan/)
})

test('npm run migrate && npm run seed work end to end on an empty database', async () => {
  const { schema, pool } = await emptySchema()
  const url = new URL(process.env.TEST_DATABASE_URL)
  url.searchParams.set('options', `-c search_path=${schema},public`)
  const env = { ...process.env, DATABASE_URL: url.toString() }
  const run = (script, args = []) => promisify(execFile)(process.execPath,
    [new URL(`../../src/db/${script}`, import.meta.url).pathname, ...args], { env })

  const first = await run('migrate.js')
  assert.match(first.stdout, /applied 000_base_schema\.sql[\s\S]*migrasi diterapkan/)
  assert.match((await run('migrate.js')).stdout, /Skema sudah terbaru/)
  assert.match((await run('seed.js')).stdout, /seeded foods\.seed\.sql/)
  const { rows: [{ count }] } = await pool.query('SELECT count(*)::int AS count FROM foods')
  assert.ok(count >= 30)

  await assert.rejects(run('migrate.js', ['--baseline=002']), (error) => {
    assert.equal(error.code, 1)
    assert.match(error.stderr, /belum punya catatan/)
    return true
  })
})
