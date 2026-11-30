// M3: POST /sessions menyimpan preferensi + koordinat; jarak sesi → tempat bisa dihitung.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { migrate } from '../../src/db/migrator.js'
import { createPreferenceSessionService, distanceFromSession } from '../../src/services/preferenceSession.service.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}
const schema = `sessions_test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
const geocodeCalls = []
const sleman = { lat: -7.7156, lng: 110.3556 }
async function geocode(text) {
  geocodeCalls.push(text)
  if (text === 'Tempat Antah Berantah') return null
  return { ...sleman, address: 'Sleman, Yogyakarta' }
}
let server
let baseUrl

before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  server = createApp(pool, {
    logger: createLogger({ level: 'silent' }),
    searchPlaces: () => assert.fail('/sessions tidak boleh mencari restoran'),
    geocode,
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
const stored = async (id) => (await pool.query('SELECT * FROM sessions WHERE id = $1', [id])).rows[0]

test('a guest saves preferences with browser coordinates', async () => {
  const { token, user } = await guest()
  const { status, data } = await post('/sessions', {
    budget_min: 10000, budget_max: 25000, food_type: 'Pedas', mood: 'Laper Banget', location: { lat: -7.7829, lng: 110.3671 },
  }, token)
  assert.equal(status, 201)
  assert.deepEqual({ ...data.session, id: undefined, created_at: undefined }, {
    id: undefined, created_at: undefined, user_id: user.id, mode: 'preference',
    budget_min: 10000, budget_max: 25000, food_type: 'pedas', mood: 'laper_banget', location: { lat: -7.7829, lng: 110.3671 },
  })
  const row = await stored(data.session.id)
  assert.deepEqual(
    [row.user_id, row.budget_min, row.budget_max, row.food_type, row.mood, row.location_lat, row.location_lng],
    [user.id, 10000, 25000, 'pedas', 'laper_banget', -7.7829, 110.3671],
  )
  assert.equal(geocodeCalls.length, 0, 'koordinat browser tidak memanggil Google')
})

test('a text location is converted to coordinates via Google Places', async () => {
  const { token } = await guest()
  const { status, data } = await post('/sessions', { budget_max: 20000, location: ' Sleman, Yogyakarta ' }, token)
  assert.equal(status, 201)
  assert.deepEqual(data.session.location, { lat: sleman.lat, lng: sleman.lng })
  assert.equal(geocodeCalls.at(-1), 'Sleman, Yogyakarta')
  const row = await stored(data.session.id)
  assert.deepEqual([row.location_lat, row.location_lng, row.budget_min, row.food_type], [sleman.lat, sleman.lng, null, null])
})

test('an unknown text location is rejected with 422 and nothing is saved', async () => {
  const { token } = await guest()
  const before = (await pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n
  const { status, data } = await post('/sessions', { location: 'Tempat Antah Berantah' }, token)
  assert.equal(status, 422)
  assert.match(data.message, /Lokasi tidak ditemukan/)
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n, before)
})

test('Surprise Me needs no preferences and no location', async () => {
  const { token } = await guest()
  const { status, data } = await post('/sessions', { mode: 'surprise' }, token)
  assert.equal(status, 201)
  assert.equal(data.session.mode, 'surprise')
  assert.equal(data.session.location, null)
  const row = await stored(data.session.id)
  assert.deepEqual([row.budget_max, row.food_type, row.mood, row.location_lat], [null, null, null, null])
})

test('a registered account owns its sessions too', async () => {
  const account = (await post('/auth/register', { name: 'Amelia', email: 'sesi@example.com', password: 'aman-rahasia-123' })).data
  const { data } = await post('/sessions', { food_type: 'manis', location: { lat: 0, lng: 0 } }, account.token)
  assert.equal((await stored(data.session.id)).user_id, account.user.id)
})

test('invalid input is rejected with 400 and requires a valid session token', async () => {
  const { token } = await guest()
  for (const body of [
    {}, { location: '' }, { location: { lat: 100, lng: 0 } }, { location: 'Sleman', budget_max: '25000' },
    { location: 'Sleman', budget_min: 30000, budget_max: 10000 }, { location: 'Sleman', food_type: 'gurih' },
    { location: 'Sleman', mood: 'senang' }, { mode: 'surprise', mood: 'santai' }, { mode: 'acak' },
  ]) {
    const { status } = await post('/sessions', body, token)
    assert.equal(status, 400, JSON.stringify(body))
  }
  assert.equal((await post('/sessions', { mode: 'surprise' })).status, 401)
  assert.equal((await post('/sessions', { mode: 'surprise' }, 'f'.repeat(64))).status, 401)
})

test('distance from a saved session to any place coordinate can be computed', async () => {
  const { token, user } = await guest()
  const { data } = await post('/sessions', { location: { lat: -7.7829, lng: 110.3671 } }, token)
  const service = createPreferenceSessionService({ pool, geocode })
  const session = await service.findOwned(user, data.session.id)
  const prambanan = { lat: -7.752, lng: 110.4915 }
  const meters = distanceFromSession(session, prambanan)
  assert.ok(meters > 14_000 && meters < 14_300, `${meters} m`)
  assert.equal(distanceFromSession(session, session.location), 0)

  const surprise = (await post('/sessions', { mode: 'surprise' }, token)).data.session
  assert.equal(distanceFromSession(await service.findOwned(user, surprise.id), prambanan), null)
})

test('a session cannot be read by another user', async () => {
  const owner = await guest()
  const other = await guest()
  const { data } = await post('/sessions', { mode: 'surprise' }, owner.token)
  const service = createPreferenceSessionService({ pool, geocode })
  await assert.rejects(service.findOwned(other.user, data.session.id), { status: 404 })
  await assert.rejects(service.findOwned(owner.user, 'bukan-uuid'), { status: 404 })
  await assert.rejects(service.findOwned(owner.user, randomUUID()), { status: 404 })
})
