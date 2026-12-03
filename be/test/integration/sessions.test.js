// M3: POST /sessions mengikuti kontrak bagian 4 (mode, budget_max, food_type, mood[], query_text, radius_km, lokasi).
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createContext, TUGU } from './testApp.js'
import { createPreferenceSessionService } from '../../src/services/preferenceSession.service.js'

const geocodeCalls = []
const sleman = { lat: -7.7156, lng: 110.3556 }
async function geocode(text) {
  geocodeCalls.push(text)
  return text === 'Tempat Antah Berantah' ? null : { ...sleman, address: 'Sleman' }
}
let context
let api

before(async () => {
  context = await createContext('sessions_test', { seedFoods: false })
  api = await context.start({ geocode })
})
after(() => context.close())

const stored = async (id) => (await context.pool.query('SELECT * FROM sessions WHERE id = $1', [id])).rows[0]

test('a guest saves a search session with coordinates, chips, free text, and untouched sliders as null', async () => {
  const { token, user } = await api.guest()
  const { status, data } = await api.post('/sessions', {
    mode: 'search', budget_max: null, food_type: 'makanan_berat', mood: ['berkuah', 'gurih'],
    query_text: 'capek habis kuliah, pengen yang hangat', radius_km: null, ...TUGU, location_text: null,
  }, token)
  assert.equal(status, 201)
  assert.deepEqual(Object.keys(data), ['session_id'], 'respons hanya { session_id }')
  const row = await stored(data.session_id)
  assert.equal(row.user_id, user.id)
  assert.equal(row.mode, 'search')
  assert.equal(row.budget_max, null)
  assert.equal(row.radius_km, null)
  assert.equal(row.food_type, 'makanan_berat')
  assert.deepEqual(row.mood, ['berkuah', 'gurih'])
  assert.equal(row.query_text, 'capek habis kuliah, pengen yang hangat')
  assert.deepEqual({ lat: row.location_lat, lng: row.location_lng }, TUGU)
})

test('free text alone (no mood) is enough; mood alone (no text) is enough', async () => {
  const { token } = await api.guest()
  assert.equal((await api.post('/sessions', { query_text: 'yang anget-anget', ...TUGU }, token)).status, 201)
  assert.equal((await api.post('/sessions', { mood: ['pedas'], ...TUGU }, token)).status, 201)
  const neither = await api.post('/sessions', { food_type: 'minuman', ...TUGU }, token)
  assert.equal(neither.status, 400)
  assert.match(neither.data.message, /mood atau/)
})

test('location_text is converted to coordinates without Google (geocoder), 422 when not found', async () => {
  const { token } = await api.guest()
  geocodeCalls.length = 0
  const { status, data } = await api.post('/sessions', { mood: ['pedas'], location_text: '  Sleman ' }, token)
  assert.equal(status, 201)
  assert.deepEqual(geocodeCalls, ['Sleman'])
  const row = await stored(data.session_id)
  assert.deepEqual({ lat: row.location_lat, lng: row.location_lng }, sleman)

  const before = (await context.pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n
  const missing = await api.post('/sessions', { mood: ['pedas'], location_text: 'Tempat Antah Berantah' }, token)
  assert.equal(missing.status, 422)
  assert.match(missing.data.message, /tidak ditemukan/)
  assert.equal((await context.pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n, before, 'tidak ada yang disimpan')
})

test('Surprise Me session: no preferences and no location needed', async () => {
  const { token } = await api.guest()
  const { status, data } = await api.post('/sessions', { mode: 'surprise', mood: ['pedas'] }, token)
  assert.equal(status, 201)
  const row = await stored(data.session_id)
  assert.equal(row.mode, 'surprise')
  assert.equal(row.mood, null, 'preferensi diabaikan')
  assert.equal(row.location_lat, null)
})

test('invalid input is rejected with 400 and a valid token is required', async () => {
  const { token } = await api.guest()
  for (const body of [
    { mood: ['pedas'] },
    { mood: ['pedas'], ...TUGU, query_text: 'x'.repeat(201) },
    { mood: ['pedas'], ...TUGU, budget_max: -5 },
    { mood: ['pedas'], ...TUGU, radius_km: 20 },
    { mood: ['hangat'], ...TUGU },
    { mood: ['pedas'], lat: 'abc', lng: 110 },
    { mode: 'acak', ...TUGU },
  ]) {
    assert.equal((await api.post('/sessions', body, token)).status, 400, JSON.stringify(body))
  }
  assert.equal((await api.post('/sessions', { mood: ['pedas'], ...TUGU })).status, 401)
})

test('a session is only visible to its owner', async () => {
  const owner = await api.guest()
  const other = await api.guest()
  const { data } = await api.post('/sessions', { mood: ['pedas'], ...TUGU }, owner.token)
  const service = createPreferenceSessionService({ pool: context.pool, geocode })
  assert.equal((await service.findOwned(owner.user, data.session_id)).id, data.session_id)
  await assert.rejects(service.findOwned(other.user, data.session_id), (error) => error.status === 404)
  await assert.rejects(service.findOwned(owner.user, 'bukan-uuid'), (error) => error.status === 404)
})
