import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations/', import.meta.url))
export const SEEDS_DIR = fileURLToPath(new URL('../../seeds/', import.meta.url))

const MIGRATION_NAME = /^(\d{3})_[a-z0-9_]+\.sql$/
const SEED_NAME = /^[a-z0-9_]+\.seed\.sql$/
// Kunci global agar dua proses migrate tidak berjalan bersamaan.
const LOCK_ID = 'maumakan:migrate'

function rawChecksum(sql) {
  return createHash('sha256').update(sql).digest('hex')
}

// Normalisasi CRLF agar migrasi yang diterapkan di Linux/Docker dan Windows (autocrlf) punya checksum sama.
function checksum(sql) {
  return rawChecksum(sql.replaceAll('\r\n', '\n'))
}

// Membaca migrations/ berurutan: NNN_nama.sql, nomor unik.
export async function listMigrations(dir = MIGRATIONS_DIR) {
  const files = (await readdir(dir)).filter((file) => file.endsWith('.sql')).sort()
  const seen = new Map()
  const migrations = []
  for (const name of files) {
    const match = MIGRATION_NAME.exec(name)
    if (!match) throw new Error(`Nama migrasi tidak valid: ${name} (pola: 001_nama_perubahan.sql)`)
    if (seen.has(match[1])) throw new Error(`Nomor migrasi ganda: ${seen.get(match[1])} dan ${name}`)
    seen.set(match[1], name)
    const sql = await readFile(join(dir, name), 'utf8')
    migrations.push({ name, number: match[1], sql, checksum: checksum(sql) })
  }
  return migrations
}

async function inTransaction(db, action) {
  await db.query('BEGIN')
  try {
    await action()
    // Migrasi lama (001, 002) membawa BEGIN/COMMIT sendiri; COMMIT ganda hanya memberi WARNING.
    await db.query('COMMIT')
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  }
}

/**
 * Menerapkan migrasi yang belum tercatat di schema_migrations, satu transaksi per file.
 * Catatan dimasukkan di transaksi yang sama, jadi migrasi gagal tidak pernah tercatat.
 * Migrasi baru sebaiknya TIDAK menulis BEGIN/COMMIT sendiri.
 *
 * baseline: '002' menandai 000–002 sudah diterapkan tanpa menjalankannya,
 * untuk database lama yang skemanya dibuat manual sebelum ada runner ini.
 */
export async function migrate(pool, { dir = MIGRATIONS_DIR, baseline, log = () => {} } = {}) {
  const migrations = await listMigrations(dir)
  const db = await pool.connect()
  try {
    await db.query('SELECT pg_advisory_lock(hashtext($1))', [LOCK_ID])
    await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      checksum   CHAR(64) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`)
    const { rows } = await db.query('SELECT name, checksum FROM schema_migrations')
    const applied = new Map(rows.map((row) => [row.name, row.checksum.trim()]))

    for (const [name, sum] of applied) {
      const file = migrations.find((migration) => migration.name === name)
      if (!file) throw new Error(`Migrasi ${name} tercatat di database tetapi filenya tidak ada.`)
      if (file.checksum !== sum && rawChecksum(file.sql) !== sum) {
        throw new Error(`Migrasi ${name} sudah diterapkan lalu diubah. Jangan edit migrasi lama; buat file migrasi baru.`)
      }
    }

    if (baseline !== undefined) {
      if (!/^\d{3}$/.test(baseline)) throw new Error('Baseline harus nomor tiga digit, misalnya 002.')
      if (applied.size) throw new Error('Baseline hanya untuk database yang belum punya catatan migrasi.')
      const marked = migrations.filter((migration) => migration.number <= baseline)
      if (!marked.some((migration) => migration.number === baseline)) {
        throw new Error(`Migrasi bernomor ${baseline} tidak ditemukan.`)
      }
      await inTransaction(db, async () => {
        for (const migration of marked) {
          await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [migration.name, migration.checksum])
          applied.set(migration.name, migration.checksum)
          log(`baseline ${migration.name}`)
        }
      })
    } else if (!applied.size) {
      const { rows: [existing] } = await db.query("SELECT to_regclass('users') IS NOT NULL AS found")
      if (existing.found) {
        throw new Error('Database sudah berisi tabel tetapi belum punya catatan migrasi. '
          + 'Jika skemanya sudah setara migrasi 002, jalankan: npm run migrate -- --baseline=002')
      }
    }

    const done = []
    for (const migration of migrations.filter(({ name }) => !applied.has(name))) {
      await inTransaction(db, async () => {
        await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [migration.name, migration.checksum])
        await db.query(migration.sql)
      }).catch((error) => {
        error.message = `Migrasi ${migration.name} gagal: ${error.message}`
        throw error
      })
      done.push(migration.name)
      log(`applied ${migration.name}`)
    }
    return done
  } finally {
    await db.query('SELECT pg_advisory_unlock(hashtext($1))', [LOCK_ID]).catch(() => {})
    db.release()
  }
}

// Menjalankan semua seeds/*.seed.sql berurutan. File seed wajib aman dijalankan ulang.
export async function seed(pool, { dir = SEEDS_DIR, log = () => {} } = {}) {
  const files = (await readdir(dir)).filter((file) => SEED_NAME.test(file)).sort()
  const db = await pool.connect()
  try {
    for (const name of files) {
      await inTransaction(db, async () => db.query(await readFile(join(dir, name), 'utf8')))
        .catch((error) => {
          error.message = `Seed ${name} gagal: ${error.message}`
          throw error
        })
      log(`seeded ${name}`)
    }
    return files
  } finally {
    db.release()
  }
}
