// Tes perakit aplikasi tanpa PostgreSQL: pool diganti objek palsu.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { once } from 'node:events'
import { createApp } from '../../src/app.js'
import { createLogger } from '../../src/utils/logger.js'
import { SECURITY_HEADERS } from '../../src/middlewares/security.middleware.js'
import { FEEDBACK_LIMIT_MULTIPLIER, RECOMMENDATION_LIMIT_DIVISOR } from '../../src/routes/index.js'

async function withApp(pool, run, lines = [], options = {}) {
  const logger = createLogger({ level: 'debug', write: (line) => lines.push(JSON.parse(line)) })
  const server = createApp(pool, { logger, ...options }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('GET /health returns 200 when the database answers', async () => {
  await withApp({ query: async () => ({ rows: [] }) }, async (url) => {
    const response = await fetch(`${url}/health`)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { status: 'ok', database: 'ok', model: 'disabled' })
    assert.equal(response.headers.get('cache-control'), 'no-store')
  })
})

test('GET /health returns 503 when the database is unreachable', async () => {
  await withApp({ query: async () => { throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' }) } }, async (url) => {
    const response = await fetch(`${url}/health`)
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { status: 'error', database: 'unreachable', model: 'disabled' })
  })
})

test('unknown routes return a JSON 404', async () => {
  await withApp({}, async (url) => {
    for (const [method, path] of [['GET', '/tidak-ada'], ['DELETE', '/health'], ['GET', '/auth/login']]) {
      const response = await fetch(`${url}${path}`, { method })
      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { message: 'Endpoint tidak ditemukan.' })
    }
  })
})

test('unexpected errors become a generic 500 and are logged without secrets', async () => {
  const lines = []
  const pool = { query: async () => { throw Object.assign(new Error('password=SECRET'), { code: 'XX000' }) } }
  await withApp(pool, async (url) => {
    const token = 'a'.repeat(64)
    const response = await fetch(`${url}/auth/me?token=SECRET`, { headers: { Authorization: `Bearer ${token}` } })
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { message: 'Terjadi kesalahan server. Silakan coba lagi.' })
  }, lines)
  const error = lines.find((line) => line.level === 'error')
  assert.equal(error.error, 'XX000')
  assert.equal(error.path, '/auth/me')
  const request = lines.find((line) => line.message === 'request')
  assert.deepEqual({ method: request.method, path: request.path, status: request.status }, { method: 'GET', path: '/auth/me', status: 500 })
  assert.ok(!JSON.stringify(lines).includes('SECRET'))
  assert.ok(!JSON.stringify(lines).includes('a'.repeat(64)))
})

test('default credential limit is 30 per minute, shared by register/login/guest, separate from /recommendations', async () => {
  await withApp({}, async (url) => {
    const post = (path) => fetch(`${url}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    const statuses = []
    for (const path of ['/auth/register', '/auth/login', '/auth/guest']) {
      for (let i = 0; i < 10; i++) statuses.push((await post(path)).status)
    }
    assert.ok(!statuses.includes(429), '30 permintaan pertama tidak dibatasi')
    for (const path of ['/auth/register', '/auth/login', '/auth/guest']) {
      const limited = await post(path)
      assert.equal(limited.status, 429)
      assert.ok(Number(limited.headers.get('retry-after')) > 0)
    }
    assert.equal((await post('/recommendations')).status, 401, 'kuota rekomendasi terpisah')
  })
})

test('path parameters route to the right handler; malformed paths are 404', async () => {
  await withApp({}, async (url) => {
    assert.equal((await fetch(`${url}/favorites/0b6f1c2e-6f1a-4c55-9d1e-6c1f0f7f2a10`, { method: 'DELETE' })).status, 401, 'rute ditemukan, butuh login')
    for (const path of ['/favorites', '/favorites/a/b', '/favorites/%E0%A4%A']) {
      assert.equal((await fetch(`${url}${path}`, { method: 'DELETE' })).status, 404, path)
    }
    const preflight = await fetch(`${url}/favorites/0b6f1c2e-6f1a-4c55-9d1e-6c1f0f7f2a10`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } })
    assert.match(preflight.headers.get('access-control-allow-methods'), /DELETE/)
  })
})

test('security headers are sent on every response, including errors and CORS preflight', async () => {
  await withApp({ query: async () => ({ rows: [] }) }, async (url) => {
    const responses = [
      await fetch(`${url}/health`),
      await fetch(`${url}/tidak-ada`),
      await fetch(`${url}/health`, { headers: { Origin: 'https://evil.example' } }),
      await fetch(`${url}/auth/login`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } }),
    ]
    assert.deepEqual(responses.map((r) => r.status), [200, 404, 403, 204])
    for (const response of responses) {
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        if (name === 'Content-Type' && response.status === 204) continue
        assert.equal(response.headers.get(name), value, `${response.status} ${name}`)
      }
      assert.equal(response.headers.get('x-powered-by'), null)
    }
  })
})

test('feedback endpoints are rate limited too, with a larger quota than credentials', async () => {
  await withApp({}, async (url) => {
    const quota = 2 * FEEDBACK_LIMIT_MULTIPLIER
    for (const [method, path] of [['POST', '/swipes'], ['GET', '/history'], ['POST', '/history'], ['POST', '/favorites'], ['DELETE', '/favorites/0b6f1c2e-6f1a-4c55-9d1e-6c1f0f7f2a10']]) {
      const send = () => fetch(`${url}${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(method === 'POST' ? { body: '{}' } : {}) })
      const statuses = []
      for (let i = 0; i < quota + 1; i++) statuses.push((await send()).status)
      assert.ok(!statuses.slice(0, quota).includes(429), `${path}: ${statuses}`)
      assert.equal(statuses.at(-1), 429, path)
      break // kuota umpan balik dipakai bersama; satu endpoint sudah menghabiskannya
    }
    const shared = await fetch(`${url}/swipes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    assert.equal(shared.status, 429)
    const history = await fetch(`${url}/favorites/0b6f1c2e-6f1a-4c55-9d1e-6c1f0f7f2a10`, { method: 'DELETE' })
    assert.equal(history.status, 429, 'kuota umpan balik dipakai bersama')
  }, [], { rateLimit: 2 })
})

test('/recommendations* share a stricter quota than other endpoints (embedding uses CPU)', async () => {
  await withApp({}, async (url) => {
    const post = (path) => fetch(`${url}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    const quota = Math.ceil(30 / RECOMMENDATION_LIMIT_DIVISOR)
    const statuses = []
    for (let i = 0; i < quota; i++) statuses.push((await post(['/recommendations', '/recommendations/more', '/recommendations/surprise'][i % 3])).status)
    assert.ok(!statuses.includes(429), String(statuses))
    assert.equal((await post('/recommendations/surprise')).status, 429)
    assert.equal((await post('/sessions')).status, 401, 'kuota sesi terpisah')
  })
})

test('slow clients are cut off by request and header timeouts', () => {
  const server = createApp({}, { logger: createLogger({ level: 'silent' }) })
  assert.equal(server.requestTimeout, 30_000)
  assert.equal(server.headersTimeout, 20_000)
})
