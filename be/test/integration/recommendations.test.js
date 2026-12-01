// A5/A7: sesi → kandidat SQL → embedding (stub) → skor → Top 5 + alternatif → simpan; "more", Surprise Me, cadangan.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createContext, east, stubEmbedder, TUGU } from './testApp.js'
import { main as buildEmbeddings } from '../../seeds/build-place-embeddings.js'
import { MAX_ITEMS, TOP_N } from '../../src/ai/ranking.js'

let context
let api
let embedder
const ids = {}
const ITEM_KEYS = ['item_id', 'role', 'rank', 'match_percent', 'distance_m', 'maps_url', 'place', 'menu']
const PLACE_KEYS = ['id', 'name', 'category', 'cuisine', 'address', 'lat', 'lng', 'food_types', 'mood_tags', 'price_min', 'price_max']

before(async () => {
  context = await createContext('recommendations_test')
  ids.soto = await context.insertPlace({ name: 'Soto Pak Dhe', at: east(500), food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'],
    price_min: 12000, price_max: 20000, menu_utama: 'soto ayam kuah hangat' })
  ids.kopi = await context.insertPlace({ name: 'Kopi Tenang', at: east(800), category: 'cafe', cuisine: 'coffee_shop',
    food_types: ['minuman'], suasana: 'tenang buat nugas' })
  ids.es = await context.insertPlace({ name: 'Es Manis Bu Tini', at: east(600), food_types: ['dessert'], mood_tags: ['manis'], price_min: 8000 })
  ids.seblak = await context.insertPlace({ name: 'Seblak Mantap', at: east(400), food_types: ['makanan_berat'], mood_tags: ['pedas', 'berkuah'],
    price_min: 15000, menu_utama: 'seblak kuah pedas' })
  ids.steak = await context.insertPlace({ name: 'Steak Mahal', at: east(700), price_min: 150000, menu_utama: 'steak' })
  ids.far = await context.insertPlace({ name: 'Jauh Sekali', at: east(12000), menu_utama: 'soto kuah hangat' })
  for (let i = 0; i < 20; i++) ids[`w${i}`] = await context.insertPlace({ name: `Warung ${i}`, at: east(1000 + i * 90) })
  // Tempat berlabel menu lokal (foods + food_places).
  await context.pool.query(
    `INSERT INTO food_places (food_id, place_id, price) SELECT id, $1, 14000 FROM foods WHERE name = 'Bakso'`, [ids.w0])

  embedder = stubEmbedder()
  const logs = []
  const result = await buildEmbeddings([], (line) => logs.push(line), { embedder, pool: context.pool })
  assert.equal(result.embedded, 26)
  api = await context.start({ embedder })
})
after(() => context.close())

async function search(token, body) {
  const session = await api.post('/sessions', { ...TUGU, ...body }, token)
  assert.equal(session.status, 201, JSON.stringify(session.data))
  return { sessionId: session.data.session_id, ...(await api.post('/recommendations', { session_id: session.data.session_id }, token)) }
}

test('embed:places stores a passage vector, model, and description text for every place', async () => {
  const { rows } = await context.pool.query('SELECT name, embedding, embedding_model, description_text FROM places')
  for (const row of rows) {
    assert.equal(row.embedding.length, embedder.dim, row.name)
    assert.equal(row.embedding_model, 'test/stub-e5')
    assert.match(row.description_text, new RegExp(`^${row.name}\\.`))
  }
  const bakso = rows.find((row) => row.name === 'Warung 0')
  assert.match(bakso.description_text, /Menu: bakso\. Harga sekitar Rp 14\.000/, 'menu lokal ikut di teks')
  // Dijalankan ulang: tidak ada yang dihitung lagi.
  assert.equal((await buildEmbeddings([], () => {}, { embedder, pool: context.pool })).embedded, 0)
})

test('free text → Top 5 + alternatives with the agreed item shape, understood values, and no reasons', async () => {
  const { token } = await api.guest()
  const { status, data, sessionId } = await search(token, { query_text: 'pengen yang kuah hangat, di bawah 25rb' })
  assert.equal(status, 200)
  assert.deepEqual(Object.keys(data), ['session_id', 'understood', 'relaxed', 'top', 'alternatives'])
  assert.equal(data.session_id, sessionId)
  assert.deepEqual(data.understood, { budget_max: 25000, radius_km: 3, exclude_terms: [] })
  assert.equal(data.relaxed, false)
  assert.equal(data.top.length, TOP_N)
  assert.equal(data.alternatives.length, 5)
  assert.ok(!JSON.stringify(data).toLowerCase().includes('reason') && !JSON.stringify(data).includes('alasan'))

  const [first] = data.top
  assert.equal(first.place.name, 'Soto Pak Dhe', 'kemiripan makna menempatkan soto di atas')
  assert.deepEqual(Object.keys(first), ITEM_KEYS)
  assert.deepEqual(Object.keys(first.place), PLACE_KEYS)
  assert.equal(first.role, 'top')
  assert.equal(first.rank, 1)
  assert.ok(Number.isInteger(first.match_percent) && first.match_percent > 0 && first.match_percent <= 100)
  assert.ok(Math.abs(first.distance_m - 500) <= 2)
  assert.equal(first.maps_url, `https://www.google.com/maps/search/?api=1&query=${first.place.lat},${first.place.lng}`)
  assert.deepEqual(first.place.food_types, ['makanan_berat'])
  assert.equal(first.place.price_min, 12000)
  assert.deepEqual(data.alternatives.map((item) => item.rank), [6, 7, 8, 9, 10])
  assert.ok(data.alternatives.every((item) => item.role === 'alt'))

  const names = [...data.top, ...data.alternatives].map((item) => item.place.name)
  assert.ok(!names.includes('Steak Mahal'), 'harga di atas budget × 1,3 dibuang')
  assert.ok(!names.includes('Jauh Sekali'), 'di luar radius dibuang')
  const percents = data.top.map((item) => item.match_percent)
  assert.deepEqual(percents, [...percents].sort((a, b) => b - a), 'Top 5 urut skor')

  const saved = (await context.pool.query(
    'SELECT rank, role, score_breakdown, shown_at IS NOT NULL AS shown FROM recommendation_items WHERE session_id = $1 ORDER BY rank',
    [sessionId])).rows
  assert.equal(saved.length, MAX_ITEMS)
  assert.deepEqual(saved.map((row) => row.shown), saved.map((row) => row.rank <= 10))
  assert.deepEqual(Object.keys(saved[0].score_breakdown).sort(), ['ai', 'budget', 'chip', 'distance', 'rating', 'relaxed', 'similarity'])
  assert.equal(saved[0].score_breakdown.ai, true)
})

test('local menus are returned with the item; places without a price say so with null', async () => {
  const { token } = await api.guest()
  const { data } = await search(token, { mood: ['gurih'], food_type: 'makanan_berat' })
  const all = [...data.top, ...data.alternatives]
  const withMenu = all.find((item) => item.place.name === 'Warung 0')
  assert.ok(withMenu, 'tempat bermenu bakso (gurih) ikut')
  assert.deepEqual(withMenu.menu.map(({ name, price }) => ({ name, price })), [{ name: 'Bakso', price: 14000 }])
  assert.ok(withMenu.menu[0].food_id)
  const noPrice = all.find((item) => item.place.price_min === null && !item.menu.length)
  assert.equal(noPrice.place.price_max, null)
})

test('asking again returns the stored list (no recomputation); "more" pages through it until empty', async () => {
  const { token } = await api.guest()
  const first = await search(token, { query_text: 'kopi buat nugas' })
  const queries = embedder.calls.query
  const again = await api.post('/recommendations', { session_id: first.sessionId }, token)
  assert.deepEqual(again.data, first.data)
  assert.equal(embedder.calls.query, queries, 'tidak meng-embed ulang')

  const seen = new Set([...first.data.top, ...first.data.alternatives].map((item) => item.item_id))
  const pages = []
  for (;;) {
    const { status, data } = await api.post('/recommendations/more', { session_id: first.sessionId }, token)
    assert.equal(status, 200)
    if (!data.items.length) break
    pages.push(data.items.map((item) => item.rank))
    for (const item of data.items) {
      assert.ok(!seen.has(item.item_id), 'tidak mengulang item')
      seen.add(item.item_id)
    }
  }
  assert.deepEqual(pages, [[11, 12, 13, 14, 15], [16, 17, 18, 19, 20]])
  assert.equal(embedder.calls.query, queries, '"more" tanpa menghitung ulang')
  assert.deepEqual((await api.post('/recommendations/more', { session_id: first.sessionId }, token)).data, { items: [], remaining: 0 })
})

test('"jangan pedas" drops spicy places, unless the Pedas chip is chosen (chip wins)', async () => {
  const { token } = await api.guest()
  const names = (data) => [...data.top, ...data.alternatives].map((item) => item.place.name)
  const without = await search(token, { query_text: 'yang berkuah, jangan pedas' })
  assert.deepEqual(without.data.understood.exclude_terms, ['pedas'])
  assert.ok(!names(without.data).includes('Seblak Mantap'))
  const chip = await search(token, { query_text: 'jangan pedas', mood: ['pedas'] })
  assert.deepEqual(chip.data.understood.exclude_terms, [])
  assert.equal(chip.data.top[0].place.name, 'Seblak Mantap')
})

test('fewer than 5 candidates → radius widened step by step and relaxed: true', async () => {
  const { token } = await api.guest()
  // 3 km di barat Tugu: dalam radius 1 km tidak ada tempat sama sekali.
  const west = { lat: TUGU.lat, lng: TUGU.lng - 0.027 }
  const session = await api.post('/sessions', { ...west, radius_km: 1, mood: ['gurih'] }, token)
  const { status, data } = await api.post('/recommendations', { session_id: session.data.session_id }, token)
  assert.equal(status, 200)
  assert.equal(data.relaxed, true)
  assert.ok(data.top.length > 0)
  assert.equal(data.understood.radius_km, 1, 'yang terbaca tetap nilai pengguna')
  const again = await api.post('/recommendations', { session_id: session.data.session_id }, token)
  assert.equal(again.data.relaxed, true, 'tersimpan')
})

test('embedding failure falls back to the other components (w3 = 0) instead of failing', async () => {
  let broken = true
  const flaky = stubEmbedder({ failQueries: () => broken })
  const fallbackApi = await context.start({ embedder: flaky })
  const { token } = await fallbackApi.guest()
  const session = await fallbackApi.post('/sessions', { ...TUGU, query_text: 'kuah hangat', mood: ['berkuah'] }, token)
  const { status, data } = await fallbackApi.post('/recommendations', { session_id: session.data.session_id }, token)
  assert.equal(status, 200)
  assert.equal(data.top.length, TOP_N)
  const { rows } = await context.pool.query('SELECT score_breakdown FROM recommendation_items WHERE session_id = $1', [session.data.session_id])
  assert.ok(rows.every((row) => row.score_breakdown.ai === false))
  broken = false

  // AI dinonaktifkan (embedder bawaan createApp): tetap jalan.
  const disabledApi = await context.start()
  const guest = await disabledApi.guest()
  const plain = await disabledApi.post('/sessions', { ...TUGU, mood: ['manis'] }, guest.token)
  const result = await disabledApi.post('/recommendations', { session_id: plain.data.session_id }, guest.token)
  assert.equal(result.status, 200)
  assert.equal(result.data.top[0].place.name, 'Es Manis Bu Tini', 'chip manis tetap berpengaruh')
})

test('Surprise Me without preferences: with coordinates (near), without location, never repeating in a session', async () => {
  const { token } = await api.guest()
  const nearby = await api.post('/recommendations/surprise', { ...TUGU }, token)
  assert.equal(nearby.status, 200)
  assert.deepEqual(Object.keys(nearby.data), ['session_id', 'item'])
  assert.equal(nearby.data.item.role, 'surprise')
  assert.equal(nearby.data.item.match_percent, null)
  assert.ok(nearby.data.item.distance_m <= 5000)
  const session = (await context.pool.query('SELECT mode FROM sessions WHERE id = $1', [nearby.data.session_id])).rows[0]
  assert.equal(session.mode, 'surprise')

  const anywhere = await api.post('/recommendations/surprise', {}, token)
  assert.equal(anywhere.status, 200)
  assert.equal(anywhere.data.item.distance_m, null)
  // Tanpa lokasi: hanya dari tempat yang sudah diperkaya.
  const enrichedIds = [ids.soto, ids.kopi, ids.es, ids.seblak, ids.steak, ids.w0, ids.far]
  assert.ok(enrichedIds.includes(anywhere.data.item.place.id))

  const fromSession = await api.post('/sessions', { mode: 'surprise' }, token)
  const picked = new Set()
  for (let i = 0; i < enrichedIds.length; i++) {
    const { status, data } = await api.post('/recommendations/surprise', { session_id: fromSession.data.session_id }, token)
    assert.equal(status, 200)
    assert.ok(!picked.has(data.item.place.id), 'tidak mengulang')
    picked.add(data.item.place.id)
  }
  const done = await api.post('/recommendations/surprise', { session_id: fromSession.data.session_id }, token)
  assert.equal(done.status, 404)
})

test('sessions are private; surprise sessions cannot use /recommendations; bad ids are 400', async () => {
  const owner = await api.guest()
  const other = await api.guest()
  const { sessionId } = await search(owner.token, { mood: ['manis'] })
  assert.equal((await api.post('/recommendations', { session_id: sessionId }, other.token)).status, 404)
  assert.equal((await api.post('/recommendations/more', { session_id: sessionId }, other.token)).status, 404)
  assert.equal((await api.post('/recommendations/surprise', { session_id: sessionId }, other.token)).status, 404)
  const surprise = await api.post('/sessions', { mode: 'surprise' }, owner.token)
  assert.equal((await api.post('/recommendations', { session_id: surprise.data.session_id }, owner.token)).status, 422)
  assert.equal((await api.post('/recommendations', { session_id: 'x' }, owner.token)).status, 400)
  assert.equal((await api.post('/recommendations/surprise', { lat: 200, lng: 0 }, owner.token)).status, 400)
  assert.equal((await api.post('/recommendations', { session_id: sessionId })).status, 401)
})
