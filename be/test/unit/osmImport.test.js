// Fungsi murni impor OSM (seeds/import-osm-places.js); tanpa jaringan dan tanpa database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertSingleArea, buildQuery, collectRegion, fetchOverpass, findRegion, formatAddress, REGIONS,
  toTemplateCsv, transformElement,
} from '../../seeds/import-osm-places.js'

test('a node becomes a places row with its own coordinates and OSM tags as-is', () => {
  const { place, skip } = transformElement({
    type: 'node',
    id: 123456,
    lat: -7.7829,
    lon: 110.3671,
    tags: {
      amenity: 'restaurant',
      name: 'Gudeg Contoh',
      cuisine: 'indonesian;regional',
      opening_hours: 'Mo-Su 07:00-21:00',
      'addr:street': 'Jalan Malioboro',
      'addr:housenumber': '12',
      'addr:city': 'Yogyakarta',
    },
  })
  assert.equal(skip, undefined)
  assert.deepEqual(place, {
    source: 'osm',
    external_id: 'node/123456',
    name: 'Gudeg Contoh',
    latitude: -7.7829,
    longitude: 110.3671,
    category: 'restaurant',
    cuisine: 'indonesian;regional',
    address: 'Jalan Malioboro 12, Yogyakarta',
    opening_hours: 'Mo-Su 07:00-21:00',
  })
})

test('a way uses its center; missing cuisine and address stay empty', () => {
  const { place } = transformElement({
    type: 'way',
    id: 987,
    center: { lat: -7.75, lon: 110.29 },
    tags: { amenity: 'cafe', name: '  Kopi Contoh  ' },
  })
  assert.equal(place.external_id, 'way/987')
  assert.equal(place.name, 'Kopi Contoh')
  assert.equal(place.latitude, -7.75)
  assert.equal(place.longitude, 110.29)
  assert.equal(place.category, 'cafe')
  assert.equal(place.cuisine, null)
  assert.equal(place.address, null)
  assert.equal(place.opening_hours, null)
})

test('elements without a name or without coordinates are skipped with a reason', () => {
  assert.deepEqual(transformElement({ type: 'node', id: 1, lat: -7.8, lon: 110.4, tags: { amenity: 'cafe' } }), { skip: 'tanpa_nama' })
  assert.deepEqual(transformElement({ type: 'node', id: 2, lat: -7.8, lon: 110.4, tags: { amenity: 'cafe', name: '   ' } }), { skip: 'tanpa_nama' })
  // way tanpa center (mis. query tanpa `out center`) tidak boleh ditebak koordinatnya.
  assert.deepEqual(transformElement({ type: 'way', id: 3, tags: { amenity: 'cafe', name: 'Tanpa Titik' } }), { skip: 'tanpa_koordinat' })
  assert.deepEqual(transformElement({ type: 'relation', id: 4, center: { lat: null, lon: 110 }, tags: { amenity: 'cafe', name: 'X' } }), { skip: 'tanpa_koordinat' })
})

test('collectRegion counts categories, skips, tags, and border duplicates', () => {
  const data = {
    elements: [
      { type: 'area', id: 3605615254 },
      { type: 'node', id: 1, lat: -7.7, lon: 110.3, tags: { amenity: 'restaurant', name: 'A', cuisine: 'chicken' } },
      { type: 'way', id: 2, center: { lat: -7.7, lon: 110.3 }, tags: { amenity: 'fast_food', name: 'B', opening_hours: '24/7' } },
      { type: 'node', id: 3, lat: -7.7, lon: 110.3, tags: { amenity: 'cafe' } },
      { type: 'way', id: 4, tags: { amenity: 'cafe', name: 'D' } },
      { type: 'node', id: 5, lat: -7.7, lon: 110.3, tags: { amenity: 'cafe', name: 'Perbatasan' } },
    ],
  }
  const { places, stats } = collectRegion(data, new Set(['node/5']))
  assert.deepEqual(places.map((place) => place.external_id), ['node/1', 'way/2'])
  assert.equal(stats.elements, 5)
  assert.equal(stats.kept, 2)
  assert.deepEqual(stats.byCategory, { restaurant: 1, cafe: 0, fast_food: 1, food_court: 0 })
  assert.equal(stats.tanpa_nama, 1)
  assert.equal(stats.tanpa_koordinat, 1)
  assert.equal(stats.duplicate, 1)
  assert.equal(stats.withCuisine, 1)
  assert.equal(stats.withOpeningHours, 1)
})

test('address uses addr:full first, otherwise joins the addr:* parts present without repeats', () => {
  assert.equal(formatAddress({ 'addr:full': 'Jl. Kaliurang Km 5', 'addr:street': 'X' }), 'Jl. Kaliurang Km 5')
  assert.equal(formatAddress({ 'addr:street': 'Jalan Godean', 'addr:district': 'Godean', 'addr:city': 'Sleman', 'addr:postcode': '55564' }),
    'Jalan Godean, Godean, Sleman, 55564')
  // Urutan: district sebelum city; nilai yang sama (tanpa membedakan huruf) hanya muncul sekali.
  assert.equal(formatAddress({ 'addr:city': 'BANTUL', 'addr:district': 'Bantul' }), 'Bantul')
  // Nomor rumah tanpa nama jalan tidak bermakna sendiri.
  assert.equal(formatAddress({ 'addr:housenumber': '7' }), null)
  assert.equal(formatAddress({}), null)
})

test('the query asks for all four amenities as node/way/relation inside one admin area with centers', () => {
  const query = buildQuery(REGIONS.find(({ key }) => key === 'kulonprogo'))
  assert.match(query, /area\["boundary"="administrative"\]\["admin_level"="5"\]\["name"="Kulonprogo"\]/)
  assert.match(query, /nwr\["amenity"~"\^\(restaurant\|cafe\|fast_food\|food_court\)\$"\]\(area\.wilayah\)/)
  assert.match(query, /out center tags;/)
})

test('region names are matched loosely and an area must be found exactly once', () => {
  assert.equal(findRegion('Kulon Progo').key, 'kulonprogo')
  assert.equal(findRegion('Kab. Sleman').key, 'sleman')
  assert.equal(findRegion('kota yogyakarta').key, 'yogyakarta')
  assert.equal(findRegion('surabaya'), undefined)

  const region = REGIONS[0]
  assert.equal(assertSingleArea({ elements: [{ type: 'area', id: 7 }, { type: 'node', id: 1 }] }, region), 7)
  assert.throws(() => assertSingleArea({ elements: [{ type: 'node', id: 1 }] }, region), /ditemukan 0 kali/)
})

test('template CSV has the agreed header, BOM, quoting, and empty enrichment columns', () => {
  const csv = toTemplateCsv([{ external_id: 'node/1', name: 'Warung "Pak, Bagong"', category: 'restaurant', cuisine: null, latitude: -7.7, longitude: 110.3 }])
  assert.ok(csv.startsWith('﻿'))
  const [header, row, end] = csv.slice(1).split('\r\n')
  assert.equal(header, 'external_id,name,category,cuisine,lat,lng,food_types,mood_tags,price_min,price_max,menu_utama,suasana,cocok_untuk')
  assert.equal(row, 'node/1,"Warung ""Pak, Bagong""",restaurant,,-7.7,110.3,,,,,,,')
  assert.equal(end, '')
  // Nilai enrichment yang sudah ada ikut diekspor (daftar dipisah titik koma).
  const filled = toTemplateCsv([{ external_id: 'node/2', name: 'Soto', latitude: -7.7, longitude: 110.3,
    food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'], price_min: 12000, price_max: 20000, menu_utama: 'soto ayam, nasi' }])
  assert.equal(filled.slice(1).split('\r\n')[1], 'node/2,Soto,,,-7.7,110.3,makanan_berat,gurih;berkuah,12000,20000,"soto ayam, nasi",,')
})

test('Overpass is retried with growing delays on 429/504, then a mirror is tried', async () => {
  const calls = []
  const waits = []
  const replies = [429, 504, 504, 504, 200]
  const fetchImpl = async (url, init) => {
    calls.push({ url, agent: init.headers['User-Agent'], hasSignal: Boolean(init.signal) })
    const status = replies.shift()
    return { ok: status === 200, status, json: async () => ({ elements: [] }) }
  }
  const body = await fetchOverpass('q', { endpoints: ['https://a.test/api', 'https://b.test/api'], fetchImpl, wait: async (ms) => waits.push(ms) })
  assert.deepEqual(body, { elements: [] })
  assert.deepEqual(calls.map(({ url }) => url), [...Array(4).fill('https://a.test/api'), 'https://b.test/api'])
  assert.deepEqual(waits, [15_000, 30_000, 60_000])
  assert.ok(calls.every(({ agent, hasSignal }) => /MauMakan/.test(agent) && hasSignal))
})

test('Overpass errors that are not worth retrying move straight to the next server, and total failure throws', async () => {
  const urls = []
  const fetchImpl = async (url) => {
    urls.push(url)
    return { ok: false, status: 400, json: async () => ({}) }
  }
  await assert.rejects(fetchOverpass('q', { endpoints: ['https://a.test/api', 'https://b.test/api'], fetchImpl, wait: async () => {} }),
    /Semua server Overpass gagal: HTTP 400; HTTP 400/)
  assert.deepEqual(urls, ['https://a.test/api', 'https://b.test/api'])
})
