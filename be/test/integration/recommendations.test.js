// M4 + M5: kandidat Google (bias lokasi) + menu lokal → skor → urut → simpan semua → respons Top 5.
import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { migrate, seed } from '../../src/db/migrator.js'
import { TOP_N } from '../../src/ai/scoring.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}
const schema = `recommendations_test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
const tugu = { lat: -7.7829, lng: 110.3671 }

// Google tiruan: 25 hasil (termasuk satu ID ganda dan satu tanpa koordinat) di sekitar titik pencarian.
let searches = []
let googlePlaces = []
const place = (id, lat, lng, overrides = {}) => ({
  id, name: `Warung ${id}`, address: 'Yogyakarta', coordinates: lat === undefined ? null : { lat, lng },
  category: 'Restoran', rating: 4.5, userRatingCount: 10, priceLevel: null, googleMapsUri: null, attributions: [], ...overrides,
})
const defaultPlaces = () => [
  place('g-dekat', -7.7829, 110.3761), // ±990 m di timur Tugu
  place('g-jauh', -7.752, 110.4915), // Prambanan ±14 km
  place('g-dekat', -7.7829, 110.3761),
  place('g-tanpa-koordinat'),
  ...Array.from({ length: 21 }, (_, i) => place(`g-${i}`, -7.78, 110.37 + i / 1000)),
]
beforeEach(() => {
  searches = []
  googlePlaces = defaultPlaces()
})

let server
let baseUrl
before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  await seed(pool)
  server = createApp(pool, {
    logger: createLogger({ level: 'silent' }),
    geocode: async () => ({ ...tugu, address: 'Tugu' }),
    searchPlaces: async (query) => { searches.push(query); return { places: googlePlaces } },
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve))
  await pool.end()
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
  await admin.end()
})

async function post(path, body, token) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  return { status: response.status, data: await response.json() }
}
const guest = async () => (await post('/auth/guest', {})).data
const newSession = async (token, body = { location: tugu }) => (await post('/sessions', body, token)).data.session
const savedItems = async (sessionId) => (await pool.query(
  'SELECT google_place_id, rank, score::float AS score, score_breakdown, reason, action FROM recommendation_items WHERE session_id = $1 ORDER BY rank',
  [sessionId])).rows
async function linkMenu(googlePlaceId, foodName, price) {
  await pool.query(
    `INSERT INTO food_places (food_id, place_id, price)
     SELECT f.id, p.id, $3 FROM foods f, places p WHERE f.name = $2 AND p.google_place_id = $1`,
    [googlePlaceId, foodName, price])
}

test('a session search is biased to its coordinates; all unique candidates are scored and saved, Top 5 returned', async () => {
  const { token } = await guest()
  const session = await newSession(token)
  const { status, data } = await post('/recommendations', { session_id: session.id }, token)
  assert.equal(status, 200)
  assert.deepEqual(searches, [{ near: tugu }], 'Google dicari dengan koordinat sesi, bukan teks')
  assert.equal(data.session_id, session.id)

  const saved = await savedItems(session.id)
  assert.equal(saved.length, 20, 'maksimal 20 kandidat unik disimpan')
  assert.equal(new Set(saved.map((item) => item.google_place_id)).size, 20)
  assert.deepEqual(saved.map((item) => item.rank), Array.from({ length: 20 }, (_, i) => i + 1))
  for (let i = 1; i < saved.length; i++) assert.ok(saved[i - 1].score >= saved[i].score, 'urut menurut skor')

  assert.equal(data.places.length, TOP_N)
  assert.deepEqual(data.places.map((p) => [p.id, p.rank, p.score, p.reason]),
    saved.slice(0, TOP_N).map((item) => [item.google_place_id, item.rank, item.score, item.reason]),
    'respons = 5 teratas dari yang disimpan')
  for (const result of data.places) {
    assert.match(result.placeId, /^[0-9a-f-]{36}$/)
    assert.ok(result.coordinates)
    assert.equal(typeof result.distanceMeters, 'number')
    assert.ok(result.reason.length > 10)
    assert.deepEqual(Object.keys(result.scoreBreakdown), ['budget', 'distance', 'taste', 'rating', 'mood', 'profile'])
  }
  const rankOf = (id) => saved.find((item) => item.google_place_id === id).rank
  assert.equal(rankOf('g-jauh'), 20, 'tempat 14 km paling bawah')
  const tanpa = saved.find((item) => item.google_place_id === 'g-tanpa-koordinat')
  assert.deepEqual(tanpa.score_breakdown.distance, { value: 0.5, basis: null, weight: 0.25 }, 'jarak tak diketahui → netral')
})

test('preferences change the order: a matching menu within budget outranks nearer places', async () => {
  const { token } = await guest()
  const session = await newSession(token, { location: tugu, budget_max: 20000, food_type: 'pedas' })
  await post('/recommendations', { session_id: session.id }, token) // memastikan semua Place ID tersimpan
  await linkMenu('g-dekat', 'Ayam Geprek', 15000)
  await linkMenu('g-0', 'Rendang', 40000)

  const fresh = await newSession(token, { location: tugu, budget_max: 20000, food_type: 'pedas' })
  const { data } = await post('/recommendations', { session_id: fresh.id }, token)
  const [first] = data.places
  assert.equal(first.id, 'g-dekat')
  // Dua kontribusi terbesar: budget (0,30 × 1) lalu jarak 990 m (0,25 × 0,85 ≈ 0,21) di atas selera (0,20 × 1).
  assert.equal(first.reason, 'Direkomendasikan karena harganya masuk budget (Rp 15.000) dan jaraknya dekat, 990 m dari lokasimu.')
  assert.deepEqual([first.scoreBreakdown.budget, first.scoreBreakdown.taste], [1, 1])
  assert.deepEqual(first.foods.map((f) => [f.name, f.mood_tag, f.price]), [['Ayam Geprek', 'pedas', 15000]])
  const rendang = (await savedItems(fresh.id)).find((item) => item.google_place_id === 'g-0')
  assert.equal(rendang.score_breakdown.budget.fit, 'over', 'Rendang Rp 40.000 di atas budget Rp 20.000')
  assert.equal(rendang.score_breakdown.budget.value, 0)
})

test('local menus from foods + food_places are merged into the matching place', async () => {
  googlePlaces = [place('m-a', -7.7829, 110.3671), place('m-b', -7.7829, 110.368), place('m-c', -7.7829, 110.369)]
  const { token } = await guest()
  const session = await newSession(token)
  await post('/recommendations', { session_id: session.id }, token)
  await linkMenu('m-a', 'Ayam Geprek', 18000)
  await linkMenu('m-a', 'Es Teh Manis', 5000)
  await linkMenu('m-b', 'Gado-Gado', null)

  const { data } = await post('/recommendations', { session_id: session.id }, token)
  const result = Object.fromEntries(data.places.map((p) => [p.id, p]))
  const { rows: foods } = await pool.query("SELECT id, name FROM foods WHERE name IN ('Ayam Geprek', 'Es Teh Manis')")
  const food = Object.fromEntries(foods.map((f) => [f.name, f.id]))
  assert.deepEqual(result['m-a'].foods, [
    { id: food['Ayam Geprek'], name: 'Ayam Geprek', category: 'ayam', mood_tag: 'pedas', price: 18000, price_min: 12000, price_max: 25000 },
    { id: food['Es Teh Manis'], name: 'Es Teh Manis', category: 'minuman', mood_tag: 'manis', price: 5000, price_min: 3000, price_max: 8000 },
  ])
  assert.deepEqual(result['m-b'].foods.map((f) => [f.name, f.price, f.price_min]), [['Gado-Gado', null, 12000]])
  assert.deepEqual(result['m-c'].foods, [])
})

test('only the Google Place ID is stored, once per place', async () => {
  const { token } = await guest()
  const session = await newSession(token)
  await post('/recommendations', { session_id: session.id }, token)
  await post('/recommendations', { session_id: session.id }, token)
  const { rows } = await pool.query(
    `SELECT google_place_id, count(*)::int AS n, bool_and(name IS NULL AND address IS NULL AND latitude IS NULL AND longitude IS NULL) AS id_only
     FROM places GROUP BY google_place_id`)
  for (const row of rows) {
    assert.equal(row.n, 1, row.google_place_id)
    assert.equal(row.id_only, true, `${row.google_place_id}: hanya ID yang disimpan`)
  }
})

test('searching again replaces the saved results until there is feedback, then 409', async () => {
  const { token } = await guest()
  const session = await newSession(token)
  await post('/recommendations', { session_id: session.id }, token)
  googlePlaces = [place('baru-1', -7.7829, 110.3671), place('baru-2', -7.7829, 110.368)]
  assert.equal((await post('/recommendations', { session_id: session.id }, token)).status, 200)
  assert.deepEqual((await savedItems(session.id)).map((item) => item.google_place_id), ['baru-1', 'baru-2'])

  await pool.query("UPDATE recommendation_items SET action = 'like' WHERE session_id = $1 AND rank = 1", [session.id])
  googlePlaces = defaultPlaces()
  const conflict = await post('/recommendations', { session_id: session.id }, token)
  assert.equal(conflict.status, 409)
  assert.match(conflict.data.message, /sudah punya feedback/)
  assert.deepEqual((await savedItems(session.id)).map((item) => [item.google_place_id, item.action]),
    [['baru-1', 'like'], ['baru-2', null]], 'hasil dengan feedback tidak dihapus')
})

test('no results from Google: empty list, nothing saved', async () => {
  googlePlaces = []
  const { token } = await guest()
  const session = await newSession(token)
  const { status, data } = await post('/recommendations', { session_id: session.id }, token)
  assert.equal(status, 200)
  assert.deepEqual(data, { session_id: session.id, places: [], alternatives: [] })
  assert.deepEqual(await savedItems(session.id), [])
})

test('the session must belong to the caller and must have a location', async () => {
  const owner = await guest()
  const other = await guest()
  const session = await newSession(owner.token)
  assert.equal((await post('/recommendations', { session_id: session.id }, other.token)).status, 404)
  assert.equal((await post('/recommendations', { session_id: randomUUID() }, owner.token)).status, 404)
  const surprise = await newSession(owner.token, { mode: 'surprise' })
  const noLocation = await post('/recommendations', { session_id: surprise.id }, owner.token)
  assert.equal(noLocation.status, 422)
  assert.match(noLocation.data.message, /tidak punya lokasi/)
  assert.equal((await post('/recommendations', { session_id: session.id })).status, 401)
  assert.deepEqual(searches, [], 'Google tidak dipanggil untuk permintaan yang ditolak')
})

test('invalid requests are rejected with 400', async () => {
  const { token } = await guest()
  for (const body of [{}, { session_id: 'abc' }, { session_id: randomUUID(), location: 'Sleman' }, { location: '' }]) {
    assert.equal((await post('/recommendations', body, token)).status, 400, JSON.stringify(body))
  }
})

test('the legacy text location creates a session, so its results are scored and saved too', async () => {
  const { token, user } = await guest()
  const { status, data } = await post('/recommendations', { location: ' Sleman ' }, token)
  assert.equal(status, 200)
  assert.deepEqual(searches, [{ near: tugu }], 'teks di-geocode lalu dicari dengan bias lokasi')
  const { rows: [session] } = await pool.query('SELECT user_id, location_lat, location_lng FROM sessions WHERE id = $1', [data.session_id])
  assert.deepEqual(session, { user_id: user.id, location_lat: tugu.lat, location_lng: tugu.lng })
  assert.equal(data.places.length, TOP_N)
  assert.equal((await savedItems(data.session_id)).length, 20)
  assert.ok(data.places.every((p) => typeof p.distanceMeters === 'number' && p.reason))
})
