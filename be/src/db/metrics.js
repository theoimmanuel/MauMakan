// npm run metrics                        → persentase Like dari 5 rekomendasi teratas, semua data
// npm run metrics -- --since=2026-11-01   → hanya rekomendasi sejak tanggal itu
import { loadConfig } from '../config/env.js'
import { createPool } from './pool.js'
import { top5LikeMetrics } from '../repositories/recommendation.repository.js'

const arg = process.argv.slice(2).find((value) => value.startsWith('--since='))
const since = arg ? arg.slice('--since='.length) : null

let pool
try {
  if (since !== null && Number.isNaN(Date.parse(since))) throw new Error('--since harus tanggal, misalnya 2026-11-01.')
  pool = createPool(loadConfig().databaseUrl)
  console.log(JSON.stringify(await top5LikeMetrics(pool, { since }), null, 2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await pool?.end()
}
