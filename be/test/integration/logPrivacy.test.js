// M9: log tidak memuat password, token, atau data pribadi — dicek lewat alur pengguna lengkap.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { migrate, seed } from '../../src/db/migrator.js'
import { stubEmbedder } from './testApp.js'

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
  queryText: 'habis putus sama pacar pengen soto anget',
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
  for (let i = 0; i < 6; i++) {
    await pool.query(
      `INSERT INTO places (source, external_id, name, latitude, longitude, mood_tags) VALUES ('osm', $1, $2, $3, $4, '{gurih}')`,
      [`node/${i}`, `Warung ${i}`, Number(secrets.lat), Number(secrets.lng) + i / 1000])
  }
  // Embedding kueri selalu gagal: jalur peringatan (logger.warn) ikut diperiksa.
  server = createApp(pool, {
    logger: createLogger({ level: 'debug', write: (line) => lines.push(line) }),
    geocode: async () => ({ lat: Number(secrets.lat), lng: Number(secrets.lng) }),
    embedder: stubEmbedder({ failQueries: () => true }),
    rateLimit: 1000,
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

test('a full user journey leaves no passwords, tokens, free text, or personal data in the logs', async () => {
  const account = (await call('POST', '/auth/register', null, { name: secrets.name, email: secrets.email, password: secrets.password })).data
  await call('POST', '/auth/login', null, { email: secrets.email.toUpperCase(), password: secrets.password })
  await call('POST', '/auth/login', null, { email: secrets.email, password: `${secrets.password}-salah` })
  await call('POST', '/auth/register', null, { name: secrets.name, email: secrets.email, password: secrets.password }) // 409
  await call('GET', '/auth/me', account.token)
  await call('POST', '/sessions', account.token, { location_text: secrets.address, query_text: secrets.queryText })
  const coords = (await call('POST', '/sessions', account.token, {
    lat: Number(secrets.lat), lng: Number(secrets.lng), query_text: secrets.queryText,
  })).data
  const result = (await call('POST', '/recommendations', account.token, { session_id: coords.session_id })).data
  const [first, second] = result.top
  await call('POST', '/recommendations/more', account.token, { session_id: coords.session_id })
  await call('POST', '/swipes', account.token, { item_id: first.item_id, action: 'like' })
  await call('POST', '/swipes', account.token, { item_id: second.item_id, action: 'skip' })
  await call('POST', '/history', account.token, { item_id: first.item_id })
  await call('GET', `/history?session_id=${coords.session_id}&email=${encodeURIComponent(secrets.email)}`, account.token)
  await call('POST', '/favorites', account.token, { place_id: first.place.id })
  await call('GET', '/favorites', account.token)
  await call('DELETE', `/favorites/${first.place.id}`, account.token)
  await call('POST', '/recommendations/surprise', account.token, { lat: Number(secrets.lat), lng: Number(secrets.lng) })
  await call('GET', '/stats', account.token)
  await call('POST', '/auth/guest', null, {})
  await call('GET', '/auth/me', 'f'.repeat(64))
  await call('POST', '/auth/logout', account.token)
  await call('POST', '/sessions', account.token, { location_text: secrets.address }, { Cookie: `session=${secrets.password}` })

  assert.ok(lines.length >= 20, `log terlalu sedikit (${lines.length})`)
  assert.ok(lines.some((line) => line.includes('"level":"warn"')), 'peringatan embedding ikut diperiksa')
  const log = lines.join('\n')
  for (const [kind, value] of Object.entries(secrets)) {
    assert.ok(!log.includes(value), `log memuat ${kind}`)
    assert.ok(!log.toLowerCase().includes(value.toLowerCase()), `log memuat ${kind} (huruf besar/kecil)`)
  }
  assert.ok(!log.includes('soto anget'), 'potongan teks bebas tidak dicatat')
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
