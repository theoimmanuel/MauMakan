import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listMigrations } from '../../src/db/migrator.js'

const dirs = []
async function dirWith(files) {
  const dir = await mkdtemp(join(tmpdir(), 'maumakan-migrations-'))
  dirs.push(dir)
  for (const [name, sql] of Object.entries(files)) await writeFile(join(dir, name), sql)
  return dir
}
after(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))))

test('repo migrations are numbered, ordered, and start from the base schema', async () => {
  const migrations = await listMigrations()
  assert.deepEqual(migrations.slice(0, 3).map(({ name }) => name),
    ['000_base_schema.sql', '001_user_auth.sql', '002_google_places.sql'])
  const numbers = migrations.map(({ number }) => number)
  assert.deepEqual(numbers, [...numbers].sort())
  for (const migration of migrations) assert.match(migration.checksum, /^[a-f0-9]{64}$/)
})

test('files are sorted by number and non-SQL files are ignored', async () => {
  const dir = await dirWith({ '010_b.sql': 'SELECT 2', '002_a.sql': 'SELECT 1', 'README.md': '#' })
  assert.deepEqual((await listMigrations(dir)).map(({ name }) => name), ['002_a.sql', '010_b.sql'])
})

test('invalid names and duplicate numbers are rejected', async () => {
  for (const name of ['1_a.sql', '001-a.sql', '001_A.sql', 'abc.sql']) {
    await assert.rejects(listMigrations(await dirWith({ [name]: 'SELECT 1' })), /tidak valid/)
  }
  await assert.rejects(listMigrations(await dirWith({ '003_a.sql': '', '003_b.sql': '' })), /ganda/)
})

test('checksum changes when a file changes', async () => {
  const [before] = await listMigrations(await dirWith({ '001_a.sql': 'SELECT 1' }))
  const [changed] = await listMigrations(await dirWith({ '001_a.sql': 'SELECT 1 ' }))
  assert.notEqual(before.checksum, changed.checksum)
})
