// M7: profil selera dari Like/Skip, "Bukan ini" tanpa Google, Surprise Me, dan metrik Top 5.
import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { migrate, seed } from '../../src/db/migrator.js'
import { top5LikeMetrics } from '../../src/repositories/recommendation.repository.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}
const schema = `personalization_test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
const here = { lat: -7.7829, lng: 110.3671 }

// Semua tempat sama jarak dan rating-nya; hanya nama (→ tag kata kunci) yang membedakan.
// Tanpa profil, skor seri sehingga urutan = urutan Google: tempat kopi di atas, geprek di bawah.
const NAMES = {
  'p-kopi-1': 'Kopi Klotok', 'p-kopi-2': 'Kafe Senja', 'p-netral-1': 'Warung Bu Sri', 'p-netral-2': 'Warung Pak Darto',
  'p-roti': 'Toko Roti Manis', 'p-netral-3': 'Warung Mbok Yem', 'p-netral-4': 'Warung Lik Man', 'p-netral-5': 'Warung Sederhana',
  'p-geprek-1': 'Ayam Geprek Bu Rum', 'p-geprek-2': 'Ayam Penyet Pak Ndut', 'p-netral-6': 'Warung Barokah', 'p-netral-7': 'Warung Pojok',
}
const ORDER = Object.keys(NAMES)
const calls = { search: 0, geocode: 0, details: 0 }
let randomValue = 0
beforeEach(() => {
  Object.assign(calls, { search: 0, geocode: 0, details: 0 })
  randomValue = 0
})

let server
let baseUrl
before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  await seed(pool)
  server = createApp(pool, {
    logger: createLogger({ level: 'silent' }),
    random: () => randomValue,
    geocode: async () => { calls.geocode++; return here },
    getPlaceDetails: async () => { calls.details++; return null },
    searchPlaces: async () => {
      calls.search++
      return { places: ORDER.map((id) => ({
        id, name: NAMES[id], address: 'Yogyakarta', coordinates: here, category: 'Restoran',
        rating: 4.5, userRatingCount: 100, priceLevel: null, googleMapsUri: null, attributions: [],
      })) }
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

async function post(path, token, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  })
  return { status: response.status, data: await response.json() }
}
const guest = async () => (await post('/auth/guest', null, {})).data
const session = async (token, body = { location: here }) => (await post('/sessions', token, body)).data.session.id
async function recommend(token, sessionId) {
  const { status, data } = await post('/recommendations', token, { session_id: sessionId })
  assert.equal(status, 200)
  return [...data.places, ...data.alternatives].map((place) => place.id)
}
const swipe = (token, sessionId, id, action) => post('/swipes', token, { session_id: sessionId, google_place_id: id, action })

test('after a few Likes and Skips the order of new results changes for that user only', async () => {
  const me = await guest()
  const first = await session(me.token)
  const baseline = await recommend(me.token, first)
  assert.deepEqual(baseline, ORDER, 'tanpa profil: urutan Google')

  for (const id of ['p-geprek-1', 'p-geprek-2']) assert.equal((await swipe(me.token, first, id, 'like')).status, 200)
  for (const id of ['p-kopi-1', 'p-kopi-2']) assert.equal((await swipe(me.token, first, id, 'skip')).status, 200)
  const { rows: profile } = await pool.query(
    'SELECT tag, weight FROM user_taste_profiles WHERE user_id = $1 ORDER BY tag', [me.user.id])
  assert.deepEqual(profile.map((row) => [row.tag, Math.round(row.weight * 1000) / 1000]),
    [['taste:pedas', 2], ['taste:ringan', -1]])

  const personalized = await recommend(me.token, await session(me.token))
  assert.notDeepEqual(personalized, baseline)
  assert.deepEqual(personalized.slice(0, 2), ['p-geprek-1', 'p-geprek-2'], 'yang disukai naik ke atas')
  assert.deepEqual(personalized.slice(-2), ['p-kopi-1', 'p-kopi-2'], 'yang dilewati turun ke bawah')

  const stranger = await guest()
  assert.deepEqual(await recommend(stranger.token, await session(stranger.token)), ORDER, 'user lain tidak terpengaruh')
})

test('changing a Like to a Skip moves the profile down instead of stacking', async () => {
  const me = await guest()
  const id = await session(me.token)
  await recommend(me.token, id)
  await swipe(me.token, id, 'p-geprek-1', 'like')
  await swipe(me.token, id, 'p-geprek-1', 'like')
  await swipe(me.token, id, 'p-geprek-1', 'skip')
  const { rows } = await pool.query('SELECT weight FROM user_taste_profiles WHERE user_id = $1 AND tag = $2', [me.user.id, 'taste:pedas'])
  assert.ok(Math.abs(rows[0].weight + 0.5) < 1e-6, `bobot ${rows[0].weight}`)
})

test('"Bukan ini" records a Skip and returns the next, varied alternative without calling Google', async () => {
  const me = await guest()
  const id = await session(me.token)
  await recommend(me.token, id)
  Object.assign(calls, { search: 0, geocode: 0, details: 0 })

  const first = await post('/recommendations/next', me.token, { session_id: id, google_place_id: 'p-kopi-1' })
  assert.equal(first.status, 200)
  assert.equal(first.data.rejected, 'p-kopi-1')
  assert.equal(first.data.next.id, 'p-netral-1', 'p-kopi-2 (rank 2) sejenis dengan yang ditolak, jadi dilewati')
  assert.deepEqual(Object.keys(first.data.next), ['id', 'rank', 'score', 'reason', 'scoreBreakdown', 'tags'])
  assert.equal(first.data.remaining, ORDER.length - 2)
  const { rows: [item] } = await pool.query(
    "SELECT action FROM recommendation_items WHERE session_id = $1 AND google_place_id = 'p-kopi-1'", [id])
  assert.equal(item.action, 'skip')

  // Terus "Bukan ini" sampai habis: setiap tempat muncul sekali.
  const seen = ['p-kopi-1', first.data.next.id]
  let current = first.data.next.id
  for (;;) {
    const { data } = await post('/recommendations/next', me.token, { session_id: id, google_place_id: current })
    if (!data.next) {
      assert.equal(data.remaining, 0)
      break
    }
    seen.push(data.next.id)
    current = data.next.id
  }
  assert.deepEqual([...seen].sort(), [...ORDER].sort())
  assert.deepEqual(calls, { search: 0, geocode: 0, details: 0 }, 'tidak ada panggilan Google sama sekali')
})

test('"Bukan ini" is limited to the owner\'s recommended places', async () => {
  const owner = await guest()
  const id = await session(owner.token)
  await recommend(owner.token, id)
  assert.equal((await post('/recommendations/next', (await guest()).token, { session_id: id, google_place_id: 'p-kopi-1' })).status, 404)
  assert.equal((await post('/recommendations/next', owner.token, { session_id: id, google_place_id: 'p-tidak-ada' })).status, 404)
  assert.equal((await post('/recommendations/next', owner.token, { session_id: id })).status, 400)
})

test('Surprise Me with a location: weighted random pick from the Top-N, preferences ignored, results saved', async () => {
  const me = await guest()
  const id = await session(me.token, { location: here, food_type: 'manis', budget_max: 5000 })
  randomValue = 0
  const lowest = await post('/recommendations/surprise', me.token, { session_id: id })
  assert.equal(lowest.status, 200)
  assert.equal(lowest.data.kind, 'place')
  assert.equal(lowest.data.place.id, ORDER[0], 'random 0 → peringkat 1')
  assert.equal(lowest.data.alternatives.length, ORDER.length - 1)
  assert.ok(!lowest.data.alternatives.some((place) => place.id === lowest.data.place.id))

  randomValue = 0.999999
  const highest = (await post('/recommendations/surprise', me.token, { session_id: id })).data
  assert.equal(highest.place.id, ORDER[9], 'random mendekati 1 → peringkat 10, tidak pernah di luar Top 10')

  const { rows } = await pool.query(
    "SELECT count(*)::int AS n, bool_and(score_breakdown->'taste'->>'basis' IS NULL AND score_breakdown->'budget'->>'basis' IS NULL) AS no_prefs FROM recommendation_items WHERE session_id = $1", [id])
  assert.deepEqual(rows[0], { n: ORDER.length, no_prefs: true })
})

test('Surprise Me without a location picks a food from the local catalog, weighted by the taste profile', async () => {
  const me = await guest()
  const noLocation = await session(me.token, { mode: 'surprise' })
  const plain = await post('/recommendations/surprise', me.token, { session_id: noLocation })
  assert.equal(plain.status, 200)
  assert.equal(plain.data.kind, 'food')
  assert.equal(plain.data.place, null)
  assert.ok(plain.data.food.name)
  assert.equal(plain.data.food.reason, 'Dipilih acak dari katalog MauMakan.')

  await pool.query(
    "INSERT INTO user_taste_profiles (user_id, tag, weight) VALUES ($1, 'taste:pedas', 4), ($1, 'taste:manis', -4)", [me.user.id])
  // Seed punya 9 makanan pedas, jadi Top-10 = 9 pedas (bobot ±0,96) + 1 makanan netral (0,5); manis (±0,04) tidak masuk.
  const tastes = []
  for (let i = 0; i < 20; i++) {
    randomValue = i / 20
    const { data } = await post('/recommendations/surprise', me.token, { session_id: noLocation })
    tastes.push(data.food.mood_tag)
    if (data.food.mood_tag === 'pedas') {
      assert.equal(data.food.reason, 'Dipilih acak dari makanan yang mirip seleramu.')
      assert.ok(data.food.tags.includes('taste:pedas'))
    }
  }
  const pedas = tastes.filter((taste) => taste === 'pedas').length
  assert.ok(pedas >= 17, `sebagian besar pedas: ${tastes.join(',')}`)
  assert.ok(!tastes.includes('manis'), 'makanan yang dihindari tidak pernah terpilih')
  assert.deepEqual(calls, { search: 0, geocode: 0, details: 0 })
})

test('metrics: share of Likes among the top 5 recommendations', async () => {
  const me = await guest()
  const id = await session(me.token)
  const ranked = await recommend(me.token, id)
  await swipe(me.token, id, ranked[0], 'like')
  await swipe(me.token, id, ranked[1], 'like')
  await swipe(me.token, id, ranked[2], 'skip')
  await swipe(me.token, id, ranked[8], 'like') // di luar Top 5, tidak dihitung
  assert.deepEqual(await top5LikeMetrics(pool, { userId: me.user.id }), {
    sessions: 1, top5_items: 5, top5_with_feedback: 3, top5_likes: 2, like_rate_percent: 66.7, like_rate_of_shown_percent: 40,
  })
  assert.equal((await top5LikeMetrics(pool, { userId: me.user.id, since: '2999-01-01' })).top5_items, 0)

  const url = new URL(process.env.TEST_DATABASE_URL)
  url.searchParams.set('options', `-c search_path=${schema},public`)
  const run = (args) => promisify(execFile)(process.execPath,
    [new URL('../../src/db/metrics.js', import.meta.url).pathname, ...args], { env: { ...process.env, DATABASE_URL: url.toString() } })
  const all = JSON.parse((await run([])).stdout)
  assert.ok(all.top5_items >= 5 && all.like_rate_percent > 0)
  await assert.rejects(run(['--since=kemarin']), (error) => error.code === 1 && /--since/.test(error.stderr))
})
