// M9: log tidak memuat password, token, atau data pribadi — dicek lewat alur pengguna lengkap.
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
const schema = `log_privacy_test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
const lines = []
const secrets = {
  name: 'Ratna Kirana Wijayanti',
  email: 'ratna.kirana.pribadi@example.com',
  password: 'kata-sandi-sangat-rahasia-77',
  address: 'Jalan Kaliurang Km 5 Nomor 17',
  lat: '-7.761234',
  lng: '110.381234',
}
const tokens = []
let server
let baseUrl

before(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  await seed(pool)
  server = createApp(pool, {
    logger: createLogger({ level: 'debug', write: (line) => lines.push(line) }),
    geocode: async () => ({ lat: Number(secrets.lat), lng: Number(secrets.lng) }),
    searchPlaces: async () => ({ places: ['g-1', 'g-2', 'g-3'].map((id) => ({
      id, name: `Warung ${id}`, address: 'Yogyakarta', coordinates: { lat: Number(secrets.lat), lng: Number(secrets.lng) },
      category: 'Restoran', rating: 4.5, userRatingCount: 10, priceLevel: null, googleMapsUri: null, attributions: [],
    })) }),
    getPlaceDetails: async (id) => {
      if (id === 'g-2') throw new HttpError(502, 'Gagal')
      return { name: 'Warung', address: null, coordinates: null, googleMapsUri: null }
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

async function call(method, path, token, body, headers = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (data?.token) tokens.push(data.token)
  return { status: response.status, data }
}

test('a full user journey leaves no passwords, tokens, or personal data in the logs', async () => {
  const account = (await call('POST', '/auth/register', null, { name: secrets.name, email: secrets.email, password: secrets.password })).data
  await call('POST', '/auth/login', null, { email: secrets.email.toUpperCase(), password: secrets.password })
  await call('POST', '/auth/login', null, { email: secrets.email, password: `${secrets.password}-salah` })
  await call('POST', '/auth/register', null, { name: secrets.name, email: secrets.email, password: secrets.password }) // 409
  await call('GET', '/auth/me', account.token)
  const text = (await call('POST', '/sessions', account.token, { location: secrets.address, food_type: 'pedas' })).data.session
  const coords = (await call('POST', '/sessions', account.token, { location: { lat: Number(secrets.lat), lng: Number(secrets.lng) } })).data.session
  await call('POST', '/recommendations', account.token, { session_id: coords.id })
  await call('POST', '/recommendations', account.token, { location: secrets.address })
  await call('POST', '/swipes', account.token, { session_id: coords.id, google_place_id: 'g-1', action: 'like' })
  await call('POST', '/swipes', account.token, { session_id: coords.id, google_place_id: 'g-2', action: 'like' })
  await call('POST', '/recommendations/next', account.token, { session_id: coords.id, google_place_id: 'g-3' })
  await call('POST', '/history', account.token, { session_id: coords.id, google_place_id: 'g-1' })
  await call('GET', `/history?session_id=${coords.id}&email=${encodeURIComponent(secrets.email)}`, account.token)
  await call('POST', '/favorites', account.token, { google_place_id: 'g-2' })
  await call('GET', '/favorites', account.token)
  await call('DELETE', '/favorites/g-2', account.token)
  await call('POST', '/recommendations/surprise', account.token, { session_id: text.id })
  await call('POST', '/auth/guest', null, {})
  await call('GET', '/auth/me', 'f'.repeat(64))
  await call('POST', '/auth/logout', account.token)
  await call('POST', '/sessions', account.token, { location: secrets.address }, { Cookie: `session=${secrets.password}` })

  assert.ok(lines.length >= 20, `log terlalu sedikit (${lines.length})`)
  assert.ok(lines.some((line) => line.includes('"level":"warn"')), 'peringatan Place Details ikut diperiksa')
  const log = lines.join('\n')
  for (const [kind, value] of Object.entries(secrets)) {
    assert.ok(!log.includes(value), `log memuat ${kind}`)
    assert.ok(!log.toLowerCase().includes(value.toLowerCase()), `log memuat ${kind} (huruf besar/kecil)`)
  }
  assert.ok(!log.includes(encodeURIComponent(secrets.email)), 'query string tidak dicatat')
  assert.ok(tokens.length >= 3)
  for (const token of tokens) assert.ok(!log.includes(token), 'log memuat token')
  assert.ok(!log.includes(account.user.id), 'log tidak memuat id user')
  for (const line of lines) {
    const entry = JSON.parse(line)
    assert.deepEqual(Object.keys(entry).filter((key) => !['time', 'level', 'message', 'method', 'path', 'status', 'durationMs', 'error'].includes(key)), [],
      `field log tak terduga: ${line}`)
  }
})
