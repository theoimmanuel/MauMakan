// npm run seed:enrichment                              → baca seeds/enrichment-template.csv lalu perbarui places
// npm run seed:enrichment -- --file=seeds/batch-1.csv  → file CSV lain
// npm run seed:enrichment -- --dry-run                 → hanya validasi dan laporan, tanpa menulis
//
// Kolom yang dibaca: external_id, food_types, mood_tags, price_min, price_max, menu_utama, suasana, cocok_untuk
// (kolom lain seperti name/lat/lng hanya konteks dan diabaikan). Baris yang kolom enrichment-nya kosong semua
// dilewati. Data yang tidak diketahui dibiarkan kosong; jangan mengarang menu, harga, atau rating.
// Bila ada satu saja baris tidak valid, tidak ada yang ditulis.
// Setelah berhasil, jalankan npm run embed:places agar teks dan vektor tempat yang berubah dihitung ulang.
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { loadConfig } from '../src/config/env.js'
import { createPool } from '../src/db/pool.js'
import { transaction } from '../src/db/transaction.js'
import { FOOD_TYPES, MOODS } from '../src/config/tags.js'
import { updateEnrichment } from '../src/repositories/place.repository.js'

const DEFAULT_FILE = fileURLToPath(new URL('./enrichment-template.csv', import.meta.url))
export const ENRICHMENT_COLUMNS = ['food_types', 'mood_tags', 'price_min', 'price_max', 'menu_utama', 'suasana', 'cocok_untuk']
export const MAX_TEXT = 500
export const MAX_PRICE = 1_000_000
const BATCH_SIZE = 500

// CSV RFC 4180: koma, kutip ganda ("" = kutip), baris baru di dalam kutip, CRLF/LF, BOM di awal.
export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  const input = text.replace(/^﻿/, '')
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1 } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  const [header = [], ...body] = rows.filter((cells) => cells.some((cell) => cell.trim() !== ''))
  const names = header.map((name) => name.trim())
  return body.map((cells, index) => ({
    line: index + 2,
    values: Object.fromEntries(names.map((name, column) => [name, (cells[column] ?? '').trim()])),
  }))
}

function tagList(value, allowed, field, errors) {
  if (!value) return []
  const items = [...new Set(value.split(/[;,|]/).map((item) => item.trim().toLowerCase().replace(/\s+/g, '_')).filter(Boolean))]
  const invalid = items.filter((item) => !allowed.includes(item))
  if (invalid.length) errors.push(`${field}: "${invalid.join('", "')}" bukan salah satu dari ${allowed.join(', ')}`)
  return items.filter((item) => allowed.includes(item))
}

function price(value, field, errors) {
  if (!value) return null
  const digits = value.replace(/^rp\s*/i, '').replace(/[.\s]/g, '')
  if (!/^\d+$/.test(digits) || Number(digits) > MAX_PRICE) {
    errors.push(`${field}: "${value}" harus bilangan bulat Rupiah 0–${MAX_PRICE}`)
    return null
  }
  return Number(digits)
}

function text(value, field, errors) {
  if (!value) return null
  const clean = value.replace(/\s+/g, ' ').trim()
  if (clean.length > MAX_TEXT) errors.push(`${field}: maksimal ${MAX_TEXT} karakter`)
  return clean
}

/**
 * Satu baris CSV → { row } siap disimpan, { skip: true } bila kolom enrichment kosong semua, atau { errors }.
 */
export function parseEnrichmentRow(values) {
  if (ENRICHMENT_COLUMNS.every((column) => !values[column])) return { skip: true }
  const errors = []
  const externalId = values.external_id ?? ''
  if (!/^(node|way|relation)\/\d+$/.test(externalId)) errors.push(`external_id: "${externalId}" harus seperti node/123`)
  const row = {
    external_id: externalId,
    food_types: tagList(values.food_types, FOOD_TYPES, 'food_types', errors),
    mood_tags: tagList(values.mood_tags, MOODS, 'mood_tags', errors),
    price_min: price(values.price_min, 'price_min', errors),
    price_max: price(values.price_max, 'price_max', errors),
    menu_utama: text(values.menu_utama, 'menu_utama', errors),
    suasana: text(values.suasana, 'suasana', errors),
    cocok_untuk: text(values.cocok_untuk, 'cocok_untuk', errors),
  }
  if (row.price_min !== null && row.price_max !== null && row.price_min > row.price_max) {
    errors.push('price_min tidak boleh lebih besar dari price_max')
  }
  return errors.length ? { errors } : { row }
}

export function validateRows(parsed) {
  const rows = []
  const errors = []
  const seen = new Map()
  let skipped = 0
  for (const { line, values } of parsed) {
    const result = parseEnrichmentRow(values)
    if (result.skip) {
      skipped += 1
      continue
    }
    if (result.errors) {
      errors.push(...result.errors.map((message) => `baris ${line}: ${message}`))
      continue
    }
    if (seen.has(result.row.external_id)) {
      errors.push(`baris ${line}: external_id ${result.row.external_id} sudah ada di baris ${seen.get(result.row.external_id)}`)
      continue
    }
    seen.set(result.row.external_id, line)
    rows.push(result.row)
  }
  return { rows, errors, skipped }
}

export async function main(argv = process.argv.slice(2), log = console.log) {
  const { values: options } = parseArgs({
    args: argv,
    options: { file: { type: 'string', default: DEFAULT_FILE }, 'dry-run': { type: 'boolean', default: false } },
  })
  const file = resolve(options.file)
  const parsed = parseCsv(await readFile(file, 'utf8'))
  const { rows, errors, skipped } = validateRows(parsed)
  log(`${file}: ${parsed.length} baris, ${rows.length} terisi valid, ${skipped} kosong (dilewati), ${errors.length} galat.`)
  if (errors.length) {
    for (const message of errors.slice(0, 50)) log(`  ${message}`)
    if (errors.length > 50) log(`  ... dan ${errors.length - 50} galat lain`)
    throw new Error('CSV tidak valid; tidak ada yang ditulis.')
  }
  if (options['dry-run'] || !rows.length) return { rows: rows.length, updated: 0 }

  const pool = createPool(loadConfig().databaseUrl)
  try {
    const updated = await transaction(pool, async (db) => {
      const found = []
      for (let start = 0; start < rows.length; start += BATCH_SIZE) {
        found.push(...await updateEnrichment(db, 'osm', rows.slice(start, start + BATCH_SIZE)))
      }
      return found
    })
    const missing = rows.filter((row) => !updated.includes(row.external_id)).map((row) => row.external_id)
    log(`${updated.length} tempat diperbarui.${missing.length ? ` ${missing.length} external_id tidak ada di database: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ', ...' : ''}` : ''}`)
    const { rows: [summary] } = await pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE cardinality(food_types) > 0 OR cardinality(mood_tags) > 0 OR price_min IS NOT NULL
                OR menu_utama IS NOT NULL OR suasana IS NOT NULL OR cocok_untuk IS NOT NULL)::int AS enriched
       FROM places WHERE name IS NOT NULL`)
    log(`Tempat diperkaya: ${summary.enriched} dari ${summary.total} (sisanya memakai teks dasar OSM).`)
    log('Lanjutkan dengan: npm run embed:places')
    return { rows: rows.length, updated: updated.length }
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
