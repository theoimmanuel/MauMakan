// npm run migrate                     → terapkan migrasi yang belum dijalankan
// npm run migrate -- --baseline=002   → tandai 000–002 sudah diterapkan (database lama)
import { loadConfig } from '../config/env.js'
import { createPool } from './pool.js'
import { migrate } from './migrator.js'

const args = process.argv.slice(2)
const flag = args.findIndex((arg) => arg === '--baseline' || arg.startsWith('--baseline='))
const baseline = flag === -1 ? undefined : (args[flag].split('=')[1] ?? args[flag + 1])

let pool
try {
  pool = createPool(loadConfig().databaseUrl)
  const applied = await migrate(pool, { baseline, log: (line) => console.log(line) })
  console.log(applied.length ? `${applied.length} migrasi diterapkan.` : 'Skema sudah terbaru.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await pool?.end()
}
