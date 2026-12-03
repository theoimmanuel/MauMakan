import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCsv, parseEnrichmentRow, validateRows } from '../../seeds/import-enrichment.js'

test('CSV parser: BOM, quotes, escaped quotes, commas and newlines inside quotes, CRLF', () => {
  const rows = parseCsv('﻿external_id,name,menu_utama\r\nnode/1,"Warung ""Pak, Bagong""","soto, nasi\npecel"\r\n\r\nway/2,Kopi,\r\n')
  assert.deepEqual(rows, [
    { line: 2, values: { external_id: 'node/1', name: 'Warung "Pak, Bagong"', menu_utama: 'soto, nasi\npecel' } },
    { line: 3, values: { external_id: 'way/2', name: 'Kopi', menu_utama: '' } },
  ])
})

test('a filled row is normalized: tags validated against config/tags.js, prices as whole Rupiah', () => {
  assert.deepEqual(parseEnrichmentRow({
    external_id: 'node/123', name: 'diabaikan', food_types: 'Makanan Berat', mood_tags: 'gurih; berkuah;gurih',
    price_min: 'Rp 12.000', price_max: '20000', menu_utama: ' soto ayam,  nasi ', suasana: 'tenang', cocok_untuk: '',
  }), { row: {
    external_id: 'node/123', food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'], price_min: 12000, price_max: 20000,
    menu_utama: 'soto ayam, nasi', suasana: 'tenang', cocok_untuk: null,
  } })
})

test('rows without any enrichment are skipped; invalid values are reported, not guessed', () => {
  assert.deepEqual(parseEnrichmentRow({ external_id: 'node/1', name: 'Kosong', food_types: '', mood_tags: '' }), { skip: true })
  const { errors } = parseEnrichmentRow({ external_id: 'node/1', food_types: 'nasi', mood_tags: 'hangat', price_min: '30rb', price_max: '' })
  assert.equal(errors.length, 3)
  assert.match(errors.join('\n'), /food_types: "nasi"/)
  assert.match(errors.join('\n'), /mood_tags: "hangat"/)
  assert.match(errors.join('\n'), /price_min/)
  assert.match(parseEnrichmentRow({ external_id: 'node/1', price_min: '30000', price_max: '20000' }).errors[0], /lebih besar/)
  assert.match(parseEnrichmentRow({ external_id: 'abc', suasana: 'ramai' }).errors[0], /external_id/)
})

test('validateRows reports line numbers and duplicate ids', () => {
  const { rows, errors, skipped } = validateRows([
    { line: 2, values: { external_id: 'node/1', mood_tags: 'pedas' } },
    { line: 3, values: { external_id: 'node/2' } },
    { line: 4, values: { external_id: 'node/1', mood_tags: 'manis' } },
    { line: 5, values: { external_id: 'node/3', food_types: 'snack' } },
  ])
  assert.equal(rows.length, 1)
  assert.equal(skipped, 1)
  assert.deepEqual(errors.map((error) => error.split(':')[0]), ['baris 4', 'baris 5'])
})
