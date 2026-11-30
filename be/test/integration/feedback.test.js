// M6: Like/Skip, riwayat, dan favorit tersimpan di server, hanya untuk pemiliknya.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { HttpError } from '../../src/utils/httpError.js'
import { migrate, seed } from '../../src/db/migrator.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}
const schema = `feedback_test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
const tugu = { lat: -7.7829, lng: 110.3671 }
const ids = ['g-a', 'g-b', 'g-c', 'g-rusak', 'g-e', 'g-f']
const detailsCalls = []

let server
let baseUrl
before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  await seed(pool)
  server = createApp(pool, {
    logger: createLogger({ level: 'silent' }),
    geocode: async () => tugu,
    searchPlaces: async () => ({ places: ids.map((id, i) => ({
      id, name: `Warung ${id}`, address: 'Yogyakarta', coordinates: { lat: tugu.lat, lng: tugu.lng + i / 1000 },
      category: 'Restoran', rating: 4.5, userRatingCount: 10, priceLevel: null, googleMapsUri: null, attributions: [],
    })) }),
    getPlaceDetails: async (id) => {
      detailsCalls.push(id)
      if (id === 'g-rusak') throw new HttpError(502, 'Gagal')
      return { name: `Detail ${id}`, address: `Alamat ${id}`, coordinates: null, googleMapsUri: `https://maps.google.com/?q=${id}` }
    },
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

async function call(method, path, token, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null }
}
const guest = async () => (await call('POST', '/auth/guest', null, {})).data
// Sesi preferensi + rekomendasi, sehingga keenam tempat tersimpan di recommendation_items sesi itu.
async function recommended(token) {
  const session = (await call('POST', '/sessions', token, { location: tugu })).data.session
  assert.equal((await call('POST', '/recommendations', token, { session_id: session.id })).status, 200)
  return session.id
}
const swipe = (token, sessionId, googlePlaceId, action) =>
  call('POST', '/swipes', token, { session_id: sessionId, google_place_id: googlePlaceId, action })

test('Like/Skip is stored in swipes and recommendation_items.action; changing it updates the same row', async () => {
  const { token } = await guest()
  const sessionId = await recommended(token)
  const liked = await swipe(token, sessionId, 'g-a', 'Like')
  assert.equal(liked.status, 200)
  assert.deepEqual({ ...liked.data.swipe, created_at: undefined },
    { session_id: sessionId, google_place_id: 'g-a', action: 'like', tags: [], created_at: undefined })
  await swipe(token, sessionId, 'g-b', 'skip')
  await swipe(token, sessionId, 'g-a', 'skip')

  const { rows: swipes } = await pool.query(
    `SELECT p.google_place_id, sw.action, sw.food_id FROM swipes sw JOIN places p ON p.id = sw.place_id
     WHERE sw.session_id = $1 ORDER BY 1`, [sessionId])
  assert.deepEqual(swipes, [{ google_place_id: 'g-a', action: 'skip', food_id: null }, { google_place_id: 'g-b', action: 'skip', food_id: null }])
  const { rows: items } = await pool.query(
    "SELECT google_place_id, action FROM recommendation_items WHERE session_id = $1 AND action IS NOT NULL ORDER BY 1", [sessionId])
  assert.deepEqual(items, [{ google_place_id: 'g-a', action: 'skip' }, { google_place_id: 'g-b', action: 'skip' }])
  assert.equal((await call('POST', '/recommendations', token, { session_id: sessionId })).status, 409, 'hasil yang sudah diberi feedback tidak ditimpa')
})

test('swipes are only accepted for recommended places in the caller\'s own session', async () => {
  const owner = await guest()
  const other = await guest()
  const sessionId = await recommended(owner.token)
  assert.equal((await swipe(owner.token, sessionId, 'g-tidak-direkomendasikan', 'like')).status, 404)
  assert.equal((await swipe(other.token, sessionId, 'g-a', 'like')).status, 404, 'sesi milik orang lain')
  assert.equal((await swipe(owner.token, randomUUID(), 'g-a', 'like')).status, 404)
  assert.equal((await swipe(owner.token, sessionId, 'g-a', 'love')).status, 400)
  assert.equal((await swipe(null, sessionId, 'g-a', 'like')).status, 401)
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM swipes WHERE session_id = $1', [sessionId])
  assert.equal(rows[0].n, 0)
})

test('history survives a reload: a new login sees likes, skips, and the chosen place, newest first', async () => {
  const credentials = { name: 'Amelia', email: 'riwayat@example.com', password: 'aman-rahasia-123' }
  const first = (await call('POST', '/auth/register', null, credentials)).data
  const sessionId = await recommended(first.token)
  await swipe(first.token, sessionId, 'g-a', 'like')
  await swipe(first.token, sessionId, 'g-b', 'skip')
  const chosen = await call('POST', '/history', first.token, { session_id: sessionId, google_place_id: 'g-a' })
  assert.equal(chosen.status, 201)
  assert.equal(chosen.data.history.action, 'chosen')
  await call('POST', '/auth/logout', first.token)

  // "Muat ulang": token lama sudah dicabut, login lagi dengan token baru.
  const again = (await call('POST', '/auth/login', null, credentials)).data
  const { status, data } = await call('GET', '/history', again.token)
  assert.equal(status, 200)
  assert.deepEqual(data.items.map((item) => [item.id, item.action]), [['g-a', 'chosen'], ['g-b', 'skip'], ['g-a', 'like']])
  assert.deepEqual({ ...data.items[1], created_at: undefined, placeId: undefined }, {
    id: 'g-b', placeId: undefined, name: 'Detail g-b', address: 'Alamat g-b', coordinates: null,
    googleMapsUri: 'https://maps.google.com/?q=g-b', action: 'skip', session_id: sessionId, created_at: undefined,
  })
  assert.equal(data.has_more, false)
})

test('history pages, filters by session, and stays private to its owner', async () => {
  const owner = await guest()
  const first = await recommended(owner.token)
  const second = await recommended(owner.token)
  for (const id of ['g-a', 'g-b', 'g-c']) await swipe(owner.token, first, id, 'like')
  await swipe(owner.token, second, 'g-e', 'skip')

  const page1 = (await call('GET', '/history?limit=3', owner.token)).data
  const page2 = (await call('GET', '/history?limit=3&offset=3', owner.token)).data
  assert.deepEqual([page1.items.length, page1.has_more, page2.items.length, page2.has_more], [3, true, 1, false])
  assert.deepEqual(page1.items[0].id, 'g-e', 'terbaru dulu')
  const filtered = (await call('GET', `/history?session_id=${second}`, owner.token)).data
  assert.deepEqual(filtered.items.map((item) => [item.id, item.session_id]), [['g-e', second]])

  const stranger = await guest()
  assert.deepEqual((await call('GET', '/history', stranger.token)).data, { items: [], has_more: false }, 'guest baru tidak melihat riwayat guest lain')
  assert.equal((await call('GET', `/history?session_id=${first}`, stranger.token)).status, 404)
  assert.equal((await call('GET', '/history?limit=999', owner.token)).status, 400)
  assert.equal((await call('GET', '/history')).status, 401)
})

test('choosing a place is recorded once per session and must come from that session', async () => {
  const { token } = await guest()
  const sessionId = await recommended(token)
  const body = { session_id: sessionId, google_place_id: 'g-c' }
  assert.equal((await call('POST', '/history', token, body)).status, 201)
  assert.equal((await call('POST', '/history', token, body)).status, 201)
  const { rows } = await pool.query('SELECT count(*)::int AS n, bool_and(food_id IS NULL) AS no_food FROM history WHERE session_id = $1', [sessionId])
  assert.deepEqual(rows[0], { n: 1, no_food: true })
  assert.equal((await call('POST', '/history', token, { ...body, google_place_id: 'g-lain' })).status, 404)
  assert.equal((await call('POST', '/history', (await guest()).token, body)).status, 404)
})

test('a Google failure for one place does not break the list', async () => {
  const { token } = await guest()
  const sessionId = await recommended(token)
  await swipe(token, sessionId, 'g-rusak', 'like')
  await swipe(token, sessionId, 'g-e', 'like')
  const { status, data } = await call('GET', '/history', token)
  assert.equal(status, 200)
  const byId = Object.fromEntries(data.items.map((item) => [item.id, item]))
  assert.equal(byId['g-rusak'].name, null)
  assert.equal(byId['g-rusak'].action, 'like')
  assert.equal(byId['g-e'].name, 'Detail g-e')
})

test('favorites: add (idempotent), list with details, delete (idempotent), owner only', async () => {
  const owner = await guest()
  const other = await guest()
  await recommended(owner.token)

  const added = await call('POST', '/favorites', owner.token, { google_place_id: 'g-a' })
  assert.equal(added.status, 201)
  assert.equal(added.data.favorite.id, 'g-a')
  assert.equal((await call('POST', '/favorites', owner.token, { google_place_id: 'g-a' })).status, 200, 'sudah ada → 200')
  await call('POST', '/favorites', owner.token, { google_place_id: 'g-b' })
  assert.equal((await call('POST', '/favorites', owner.token, { google_place_id: 'g-belum-pernah-muncul' })).status, 404)

  const listed = (await call('GET', '/favorites', owner.token)).data.favorites
  assert.deepEqual(listed.map((f) => [f.id, f.name]), [['g-b', 'Detail g-b'], ['g-a', 'Detail g-a']])
  assert.deepEqual((await call('GET', '/favorites', other.token)).data.favorites, [])

  assert.equal((await call('DELETE', '/favorites/g-a', other.token)).status, 204)
  assert.equal((await call('GET', '/favorites', owner.token)).data.favorites.length, 2, 'orang lain tidak bisa menghapus favorit pemilik')
  const removed = await call('DELETE', '/favorites/g-a', owner.token)
  assert.deepEqual([removed.status, removed.data], [204, null])
  assert.equal((await call('DELETE', '/favorites/g-a', owner.token)).status, 204)
  assert.deepEqual((await call('GET', '/favorites', owner.token)).data.favorites.map((f) => f.id), ['g-b'])
  assert.equal((await call('DELETE', '/favorites/a%2Fb', owner.token)).status, 400)
  assert.equal((await call('GET', '/favorites')).status, 401)
})

test('database keeps feedback consistent', async () => {
  const { token } = await guest()
  const sessionId = await recommended(token)
  await assert.rejects(pool.query('INSERT INTO swipes (session_id, action) VALUES ($1, $2)', [sessionId, 'like']), { code: '23514' })
  const { rows: [place] } = await pool.query("SELECT id FROM places WHERE google_place_id = 'g-a'")
  await pool.query('INSERT INTO swipes (session_id, place_id, action) VALUES ($1, $2, $3)', [sessionId, place.id, 'like'])
  await assert.rejects(pool.query('INSERT INTO swipes (session_id, place_id, action) VALUES ($1, $2, $3)', [sessionId, place.id, 'skip']), { code: '23505' })
  await pool.query('DELETE FROM sessions WHERE id = $1', [sessionId])
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM recommendation_items WHERE session_id = $1', [sessionId])
  assert.equal(rows[0].n, 0, 'hapus sesi → item rekomendasi ikut terhapus')
})
