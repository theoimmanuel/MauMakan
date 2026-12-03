// npm run seed:osm                         → ambil tempat makan DIY dari OpenStreetMap lalu upsert ke places
// npm run seed:osm -- --dry-run            → hanya laporan, tanpa menulis ke database
// npm run seed:osm -- --only=sleman        → satu wilayah saja (yogyakarta, sleman, bantul, kulonprogo, gunungkidul)
// npm run seed:osm -- --refresh            → abaikan cache seeds/osm-raw-<wilayah>.json dan panggil Overpass lagi
// npm run seed:osm -- --export-template    → tulis seeds/enrichment-template.csv dari isi places (tanpa memanggil Overpass)
//
// Data © OpenStreetMap contributors, lisensi ODbL; lihat bagian atribusi di README.
// Hanya menyimpan apa yang ada di OSM; kolom enrichment (harga, mood, menu, dst.) tidak pernah disentuh.
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { loadConfig } from '../src/config/env.js'
import { createPool } from '../src/db/pool.js'
import { transaction } from '../src/db/transaction.js'

const SEEDS_DIR = new URL('./', import.meta.url)

// areaName = nilai tag name pada batas administratif OSM (admin_level 5 di DIY), sudah dicek ke Overpass.
// Perhatikan ejaan OSM: "Kulonprogo" dan "Gunungkidul" tanpa spasi. Godean adalah kapanewon di dalam Sleman.
export const REGIONS = Object.freeze([
  { key: 'yogyakarta', label: 'Kota Yogyakarta', areaName: 'Kota Yogyakarta' },
  { key: 'sleman', label: 'Kab. Sleman', areaName: 'Sleman' },
  { key: 'bantul', label: 'Kab. Bantul', areaName: 'Bantul' },
  { key: 'kulonprogo', label: 'Kab. Kulon Progo', areaName: 'Kulonprogo' },
  { key: 'gunungkidul', label: 'Kab. Gunungkidul', areaName: 'Gunungkidul' },
])
export const CATEGORIES = Object.freeze(['restaurant', 'cafe', 'fast_food', 'food_court'])

export const OVERPASS_ENDPOINTS = Object.freeze([
  'https://overpass-api.de/api/interpreter',
  // Mirror publik, dipakai hanya bila server utama gagal.
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
])
const USER_AGENT = 'MauMakan-OSM-Import/1.0 (proyek kuliah; impor tempat makan DIY sekali jalan)'
const TIMEOUT_MS = 180_000
const MAX_RETRIES = 3
const RETRY_BASE_MS = 15_000 // 15 s, 30 s, 60 s
const RETRY_STATUS = new Set([429, 502, 503, 504])
const PAUSE_BETWEEN_REGIONS_MS = 5_000
const BATCH_SIZE = 500

// Kolom enrichment dibaca seeds/import-enrichment.js; name..lng hanya konteks untuk tim pengisi.
// food_types dan mood_tags: beberapa nilai dipisah titik koma, mis. "makanan_berat" atau "gurih;berkuah".
export const TEMPLATE_COLUMNS = ['external_id', 'name', 'category', 'cuisine', 'lat', 'lng',
  'food_types', 'mood_tags', 'price_min', 'price_max', 'menu_utama', 'suasana', 'cocok_untuk']

// ---------------------------------------------------------------------------
// Fungsi murni (diuji di test/unit/osmImport.test.js)
// ---------------------------------------------------------------------------

export function buildQuery(region) {
  return `[out:json][timeout:170];
area["boundary"="administrative"]["admin_level"="5"]["name"="${region.areaName}"]->.wilayah;
.wilayah out ids;
nwr["amenity"~"^(${CATEGORIES.join('|')})$"](area.wilayah);
out center tags;`
}

// "Kulon Progo", "Kab. Sleman", "kota yogyakarta" → kunci wilayah.
export function findRegion(input) {
  const normalize = (text) => text.toLowerCase().replace(/^(kota|kab\.?|kabupaten)\s+/, '').replace(/[^a-z]/g, '')
  const wanted = normalize(input)
  return REGIONS.find((region) => [region.key, region.label, region.areaName].some((name) => normalize(name) === wanted))
}

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null)

const ADDRESS_AREA_TAGS = ['addr:hamlet', 'addr:village', 'addr:suburb', 'addr:subdistrict',
  'addr:district', 'addr:city', 'addr:province', 'addr:postcode']

// Alamat hanya dari tag addr:* yang ada; tidak ada yang ditebak dari koordinat.
export function formatAddress(tags = {}) {
  const full = text(tags['addr:full'])
  if (full) return full
  const street = text(tags['addr:street'])
  const parts = [street && [street, text(tags['addr:housenumber'])].filter(Boolean).join(' '),
    ...ADDRESS_AREA_TAGS.map((tag) => text(tags[tag]))].filter(Boolean)
  const unique = parts.filter((part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index)
  return unique.length ? unique.join(', ') : null
}

/**
 * Satu elemen Overpass → baris places, atau alasan dilewati.
 * Node memakai lat/lon sendiri; way/relation memakai center (dari `out center`).
 * opening_hours ikut dikembalikan untuk laporan saja: places belum punya kolomnya.
 */
export function transformElement(element) {
  const tags = element?.tags ?? {}
  const name = text(tags.name)
  if (!name) return { skip: 'tanpa_nama' }
  const point = element.type === 'node' ? element : element.center
  if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lon)) return { skip: 'tanpa_koordinat' }
  return {
    place: {
      source: 'osm',
      external_id: `${element.type}/${element.id}`,
      name,
      latitude: point.lat,
      longitude: point.lon,
      category: text(tags.amenity),
      cuisine: text(tags.cuisine) === null ? null : tags.cuisine,
      address: formatAddress(tags),
      opening_hours: text(tags.opening_hours),
    },
  }
}

export function emptyStats() {
  return {
    elements: 0,
    byCategory: Object.fromEntries(CATEGORIES.map((category) => [category, 0])),
    kept: 0,
    tanpa_nama: 0,
    tanpa_koordinat: 0,
    duplicate: 0,
    withCuisine: 0,
    withOpeningHours: 0,
  }
}

/**
 * Mengubah respons Overpass satu wilayah menjadi baris places + statistik.
 * `seen` berisi external_id dari wilayah sebelumnya: elemen di perbatasan hanya dihitung sekali.
 */
export function collectRegion(data, seen = new Set()) {
  const stats = emptyStats()
  const places = []
  for (const element of data?.elements ?? []) {
    if (element.type === 'area') continue
    stats.elements++
    const { place, skip } = transformElement(element)
    if (skip) {
      stats[skip]++
      continue
    }
    if (seen.has(place.external_id)) {
      stats.duplicate++
      continue
    }
    seen.add(place.external_id)
    places.push(place)
    stats.kept++
    if (place.category in stats.byCategory) stats.byCategory[place.category]++
    if (place.cuisine) stats.withCuisine++
    if (place.opening_hours) stats.withOpeningHours++
  }
  return { places, stats }
}

// Respons valid harus memuat tepat satu area: nol berarti nama batas wilayah tidak ditemukan
// (hasil kosong yang menyesatkan), lebih dari satu berarti namanya ambigu.
export function assertSingleArea(data, region) {
  const areas = (data?.elements ?? []).filter((element) => element.type === 'area')
  if (areas.length !== 1) {
    throw new Error(`Area OSM "${region.areaName}" (${region.label}) ditemukan ${areas.length} kali; harus tepat satu.`)
  }
  return areas[0].id
}

function csvField(value) {
  if (value === null || value === undefined) return ''
  const string = String(value)
  return /[",\r\n]|^\s|\s$/.test(string) ? `"${string.replaceAll('"', '""')}"` : string
}

// CSV RFC 4180 (CRLF) dengan BOM agar Excel membaca UTF-8 dengan benar.
// Kolom enrichment berisi nilai yang sudah ada di database (kosong bila belum diisi), jadi ekspor ulang tidak menghapusnya.
export function toTemplateCsv(rows) {
  const lines = [TEMPLATE_COLUMNS.join(',')]
  for (const row of rows) {
    const list = (value) => (Array.isArray(value) && value.length ? value.join(';') : null)
    const values = { ...row, lat: row.latitude, lng: row.longitude, food_types: list(row.food_types), mood_tags: list(row.mood_tags) }
    lines.push(TEMPLATE_COLUMNS.map((column) => csvField(values[column])).join(','))
  }
  return `﻿${lines.join('\r\n')}\r\n`
}

export function formatTable(headers, rows) {
  const cells = [headers, ...rows].map((row) => row.map((cell) => String(cell)))
  const widths = headers.map((_, column) => Math.max(...cells.map((row) => row[column].length)))
  const line = (row) => row.map((cell, column) => (typeof rows[0]?.[column] === 'number'
    ? cell.padStart(widths[column]) : cell.padEnd(widths[column]))).join(' │ ')
  const rule = widths.map((width) => '─'.repeat(width)).join('─┼─')
  return [line(cells[0]), rule, ...cells.slice(1).map(line)].join('\n')
}

// ---------------------------------------------------------------------------
// Overpass
// ---------------------------------------------------------------------------

/**
 * POST ke Overpass. 429/502/503/504, timeout, dan galat jaringan diulang maks. 3 kali dengan jeda
 * bertahap; bila tetap gagal, mirror berikutnya dicoba. Respons 200 dengan remark "runtime error"
 * (query kehabisan waktu/memori di server) juga dianggap gagal.
 */
export async function fetchOverpass(query, { endpoints = OVERPASS_ENDPOINTS, fetchImpl = fetch, wait = sleep, log = () => {} } = {}) {
  const failures = []
  for (const endpoint of endpoints) {
    const host = new URL(endpoint).host
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        const delay = RETRY_BASE_MS * 2 ** (attempt - 1)
        log(`  ${host}: ${failures.at(-1)}; ulangi ke-${attempt} dalam ${delay / 1000} detik`)
        await wait(delay)
      }
      let retryable = true
      try {
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (response.ok) {
          const body = await response.json()
          if (typeof body.remark === 'string' && /error/i.test(body.remark)) {
            failures.push(`remark Overpass: ${body.remark}`)
            continue
          }
          return body
        }
        failures.push(`HTTP ${response.status}`)
        retryable = RETRY_STATUS.has(response.status)
      } catch (error) {
        failures.push(error.name === 'TimeoutError' ? `timeout ${TIMEOUT_MS / 1000} detik` : `${error.name}: ${error.message}`)
      }
      if (!retryable) break
    }
    if (endpoint !== endpoints.at(-1)) log(`  ${host} gagal (${failures.at(-1)}); mencoba mirror berikutnya`)
  }
  throw new Error(`Semua server Overpass gagal: ${failures.join('; ')}`)
}

const cacheFile = (region) => new URL(`osm-raw-${region.key}.json`, SEEDS_DIR)

async function readCache(region) {
  try {
    return JSON.parse(await readFile(cacheFile(region), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw new Error(`Cache ${fileURLToPath(cacheFile(region))} rusak: ${error.message}. Jalankan dengan --refresh.`)
  }
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

// Hanya kolom turunan OSM yang diperbarui, dan hanya bila isinya berubah (baris yang sama tidak dihitung
// "diperbarui"). cuisine/address dari OSM yang kosong tidak menghapus isi yang sudah ada.
// Kolom lain (google_place_id, created_at, kolom enrichment, embedding) tidak pernah disentuh.
const UPSERT_SQL = `
  INSERT INTO places (source, external_id, name, latitude, longitude, category, cuisine, address)
  SELECT 'osm', u.external_id, u.name, u.latitude, u.longitude, u.category, u.cuisine, u.address
  FROM unnest($1::text[], $2::text[], $3::float8[], $4::float8[], $5::text[], $6::text[], $7::text[])
    AS u (external_id, name, latitude, longitude, category, cuisine, address)
  ON CONFLICT (source, external_id) DO UPDATE SET
    name = EXCLUDED.name,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    category = EXCLUDED.category,
    cuisine = COALESCE(EXCLUDED.cuisine, places.cuisine),
    address = COALESCE(EXCLUDED.address, places.address)
  WHERE (places.name, places.latitude, places.longitude, places.category, places.cuisine, places.address)
    IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.latitude, EXCLUDED.longitude, EXCLUDED.category,
      COALESCE(EXCLUDED.cuisine, places.cuisine), COALESCE(EXCLUDED.address, places.address))
  RETURNING (xmax = 0) AS inserted`

export async function upsertPlaces(pool, places) {
  return transaction(pool, async (db) => {
    let inserted = 0
    let updated = 0
    for (let start = 0; start < places.length; start += BATCH_SIZE) {
      const batch = places.slice(start, start + BATCH_SIZE)
      const column = (key) => batch.map((place) => place[key])
      const { rows } = await db.query(UPSERT_SQL, [column('external_id'), column('name'), column('latitude'),
        column('longitude'), column('category'), column('cuisine'), column('address')])
      for (const row of rows) row.inserted ? inserted++ : updated++
    }
    return { inserted, updated, unchanged: places.length - inserted - updated }
  })
}

async function countExisting(pool, places) {
  const { rows: [row] } = await pool.query(
    "SELECT count(*)::int AS existing FROM places WHERE source = 'osm' AND external_id = ANY($1::text[])",
    [places.map((place) => place.external_id)])
  return row.existing
}

async function exportTemplate(pool, log) {
  const { rows } = await pool.query(
    `SELECT external_id, name, category, cuisine, latitude, longitude,
            food_types, mood_tags, price_min, price_max, menu_utama, suasana, cocok_untuk
     FROM places WHERE source = 'osm' ORDER BY name, external_id`)
  const file = new URL('enrichment-template.csv', SEEDS_DIR)
  await writeFile(file, toTemplateCsv(rows))
  log(`${rows.length} tempat ditulis ke ${fileURLToPath(file)}`)
  if (!rows.length) log('Belum ada tempat OSM di database; jalankan npm run seed:osm dulu.')
}

// ---------------------------------------------------------------------------
// Program
// ---------------------------------------------------------------------------

function printReport(results, totals, log) {
  const row = (label, stats) => [label, stats.elements, ...CATEGORIES.map((category) => stats.byCategory[category]),
    stats.kept, stats.tanpa_nama, stats.tanpa_koordinat, stats.duplicate, stats.withCuisine, stats.withOpeningHours]
  log('')
  log('Laporan impor OSM (jumlah tempat per wilayah dan kategori)')
  log(formatTable(
    ['Wilayah', 'Elemen', ...CATEGORIES, 'Disimpan', 'Tanpa nama', 'Tanpa koordinat', 'Duplikat', 'Punya cuisine', 'Punya opening_hours'],
    [...results.map(({ region, stats }) => row(region.label, stats)), row('TOTAL', totals)]))
  log('Duplikat = elemen yang sudah terhitung di wilayah sebelumnya (berada di perbatasan).')
}

function addStats(total, stats) {
  for (const [key, value] of Object.entries(stats)) {
    if (typeof value === 'number') total[key] += value
  }
  for (const category of CATEGORIES) total.byCategory[category] += stats.byCategory[category]
  return total
}

export async function main(argv = process.argv.slice(2), log = console.log) {
  const { values: options } = parseArgs({
    args: argv,
    options: {
      'dry-run': { type: 'boolean', default: false },
      only: { type: 'string' },
      refresh: { type: 'boolean', default: false },
      'export-template': { type: 'boolean', default: false },
    },
    strict: true,
  })

  if (options['export-template']) {
    const pool = createPool(loadConfig().databaseUrl)
    try {
      await exportTemplate(pool, log)
    } finally {
      await pool.end()
    }
    return
  }

  let regions = REGIONS
  if (options.only !== undefined) {
    const region = findRegion(options.only)
    if (!region) throw new Error(`Wilayah "${options.only}" tidak dikenal. Pilihan: ${REGIONS.map(({ key }) => key).join(', ')}`)
    regions = [region]
  }

  // 1. Ambil data per wilayah, berurutan; cache dipakai kecuali --refresh.
  const seen = new Set()
  const results = []
  let fetched = false
  for (const region of regions) {
    let data = options.refresh ? null : await readCache(region)
    const fromCache = data !== null
    if (!fromCache) {
      if (fetched) await sleep(PAUSE_BETWEEN_REGIONS_MS)
      log(`${region.label}: mengambil dari Overpass...`)
      data = await fetchOverpass(buildQuery(region), { log })
      fetched = true
    }
    const areaId = assertSingleArea(data, region)
    if (!fromCache) await writeFile(cacheFile(region), JSON.stringify(data))
    const { places, stats } = collectRegion(data, seen)
    results.push({ region, places, stats })
    log(`${region.label}: area ${areaId}, ${stats.elements} elemen, ${stats.kept} disimpan${fromCache ? ' (cache)' : ''}`)
  }

  const totals = results.reduce((total, { stats }) => addStats(total, stats), emptyStats())
  const places = results.flatMap((result) => result.places)
  printReport(results, totals, log)

  // 2. Tulis (atau, saat dry-run, hanya bandingkan) dengan database.
  log('')
  if (options['dry-run']) {
    let pool
    try {
      pool = createPool(loadConfig().databaseUrl)
      const existing = await countExisting(pool, places)
      log(formatTable(['Dry-run (tanpa menulis)', 'Baru', 'Sudah ada', 'Total'],
        [['places', places.length - existing, existing, places.length]]))
    } catch (error) {
      log(`Dry-run: perbandingan dengan database dilewati (${error.code ?? error.message.split('\n')[0]}).`)
    } finally {
      await pool?.end()
    }
    return
  }

  const pool = createPool(loadConfig().databaseUrl)
  try {
    const { inserted, updated, unchanged } = await upsertPlaces(pool, places)
    log(formatTable(['Database', 'Baru', 'Diperbarui', 'Tidak berubah', 'Total'],
      [['places', inserted, updated, unchanged, places.length]]))
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
