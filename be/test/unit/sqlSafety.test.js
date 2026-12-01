// Semua query SQL berparameter: interpolasi ${...} di dalam db.query hanya boleh untuk konstanta daftar kolom.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = fileURLToPath(new URL('../../src/', import.meta.url))
const ALLOWED = new Set(['publicColumns', 'columns', 'PLACE_COLUMNS', 'ITEM_COLUMNS', 'ENRICHED'])
// Satu-satunya query non-literal: runner migrasi/seed menjalankan file SQL dari repo (bukan input pengguna).
const TRUSTED_FILE_SQL = new Set(['db/migrator.js'])

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = await Promise.all(entries.map((entry) => (entry.isDirectory() ? sourceFiles(join(dir, entry.name)) : [join(dir, entry.name)])))
  return files.flat().filter((file) => file.endsWith('.js'))
}

test('SQL is parameterized everywhere; only constant column lists are interpolated', async () => {
  let queries = 0
  for (const file of await sourceFiles(SRC)) {
    const source = await readFile(file, 'utf8')
    for (const match of source.matchAll(/\.query\(\s*(`[^`]*`|'[^']*'|"[^"]*"|[A-Za-z_.]+)/g)) {
      queries++
      const [, sql] = match
      const relative = file.slice(SRC.length)
      assert.ok(/^[`'"]/.test(sql) || TRUSTED_FILE_SQL.has(relative), `${relative}: query bukan literal (${sql})`)
      for (const [, expression] of sql.matchAll(/\$\{([^}]*)\}/g)) {
        assert.ok(ALLOWED.has(expression.trim()), `${file}: interpolasi tidak aman \${${expression}}`)
      }
    }
  }
  assert.ok(queries > 30, `terlalu sedikit query terdeteksi (${queries})`)
})

test('the guard catches unsafe interpolation', () => {
  const unsafe = "db.query(`SELECT * FROM users WHERE email = '${email}'`)"
  const [, sql] = /\.query\(\s*(`[^`]*`)/.exec(unsafe)
  const bad = [...sql.matchAll(/\$\{([^}]*)\}/g)].map(([, e]) => e).filter((e) => !ALLOWED.has(e))
  assert.deepEqual(bad, ['email'])
})
