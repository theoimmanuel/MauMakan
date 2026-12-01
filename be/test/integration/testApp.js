// Perlengkapan bersama tes integrasi: schema PostgreSQL sementara, server, klien HTTP,
// embedder stub (tanpa model sungguhan), dan tempat makan contoh di sekitar Tugu.
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { createApp } from '../../src/app.js'
import { createEmbedder } from '../../src/ai/embedding.js'
import { createLogger } from '../../src/utils/logger.js'
import { migrate, seed } from '../../src/db/migrator.js'

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('Isi TEST_DATABASE_URL dengan database PostgreSQL khusus pengujian.')
}

export const TUGU = Object.freeze({ lat: -7.7829, lng: 110.3671 })
// Titik sejauh `meters` ke timur dari Tugu.
export const east = (meters) => ({ lat: TUGU.lat, lng: TUGU.lng + meters / (111_320 * Math.cos((TUGU.lat * Math.PI) / 180)) })

// Embedder stub: satu dimensi per kata kunci + konstanta, jadi "kuah hangat" mirip "soto kuah hangat".
export const STUB_VOCAB = ['soto', 'kuah', 'hangat', 'kopi', 'nugas', 'es', 'manis', 'pedas', 'seblak', 'steak']
export function stubEmbedder({ failQueries = () => false, model = 'test/stub-e5' } = {}) {
  const calls = { query: 0, passage: 0 }
  const embedder = createEmbedder({
    model,
    dim: STUB_VOCAB.length + 1,
    loader: async () => async (texts) => texts.map((text) => {
      const type = text.startsWith('query: ') ? 'query' : 'passage'
      calls[type] += 1
      if (type === 'query' && failQueries()) throw new Error('model rusak')
      const lower = text.toLowerCase()
      return [...STUB_VOCAB.map((word) => (lower.includes(word) ? 1 : 0)), 0.2]
    }),
  })
  return Object.assign(embedder, { calls })
}

export async function createContext(name, { seedFoods = true } = {}) {
  const schema = `${name}_${randomUUID().replaceAll('-', '')}`
  const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL })
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` })
  await admin.query(`CREATE SCHEMA ${schema}`)
  await migrate(pool)
  if (seedFoods) await seed(pool)
  const servers = []

  async function start(options = {}) {
    const server = createApp(pool, { logger: createLogger({ level: 'silent' }), rateLimit: 1000, ...options }).listen(0, '127.0.0.1')
    await once(server, 'listening')
    servers.push(server)
    const baseUrl = `http://127.0.0.1:${server.address().port}`
    async function call(method, path, token, body) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      const text = await response.text()
      return { status: response.status, data: text ? JSON.parse(text) : null }
    }
    return {
      baseUrl,
      call,
      post: (path, body, token) => call('POST', path, token, body),
      get: (path, token) => call('GET', path, token),
      guest: async () => (await call('POST', '/auth/guest', null, {})).data,
    }
  }

  // Tempat OSM contoh. fields: { name, at: { lat, lng }, category, cuisine, food_types, mood_tags, price_min, price_max, menu_utama, suasana }
  async function insertPlace(fields) {
    const { rows } = await pool.query(
      `INSERT INTO places (source, external_id, name, latitude, longitude, category, cuisine, food_types, mood_tags,
                           price_min, price_max, menu_utama, suasana)
       VALUES ('osm', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [`node/${randomUUID()}`, fields.name, fields.at.lat, fields.at.lng, fields.category ?? 'restaurant', fields.cuisine ?? null,
        fields.food_types ?? [], fields.mood_tags ?? [], fields.price_min ?? null, fields.price_max ?? null,
        fields.menu_utama ?? null, fields.suasana ?? null],
    )
    return rows[0].id
  }

  async function close() {
    for (const server of servers) if (server.listening) await new Promise((resolve) => server.close(resolve))
    await pool.end()
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await admin.end()
  }

  return { schema, pool, admin, start, insertPlace, close }
}
