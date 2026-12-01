// A2: daftar tag backend harus identik dengan chip frontend dan CHECK di migrasi 008.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { FOOD_TYPES, MOODS } from '../../src/config/tags.js'

const values = (source, name) => {
  const block = new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\n\\]`).exec(source)?.[1] ?? ''
  return [...block.matchAll(/value: '([a-z_]+)'/g)].map((match) => match[1])
}

test('config/tags.js matches fe/src/constants/preferences.js exactly (same values, same order)', async () => {
  const frontend = await readFile(new URL('../../../fe/src/constants/preferences.js', import.meta.url), 'utf8')
  assert.deepEqual(values(frontend, 'FOOD_TYPES'), [...FOOD_TYPES])
  assert.deepEqual(values(frontend, 'MOODS'), [...MOODS])
})

test('config/tags.js matches the CHECK constraints in migration 008', async () => {
  const sql = await readFile(new URL('../../migrations/008_places_enrichment.sql', import.meta.url), 'utf8')
  const list = (column) => [...new RegExp(`${column} <@ ARRAY\\[([^\\]]*)\\]`).exec(sql)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
  assert.deepEqual(list('food_types'), [...FOOD_TYPES])
  assert.deepEqual(list('mood_tags'), [...MOODS])
})
