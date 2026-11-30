// npm run seed → jalankan seeds/*.seed.sql (aman diulang). Jalankan setelah npm run migrate.
import { loadConfig } from '../config/env.js'
import { createPool } from './pool.js'
import { seed } from './migrator.js'

let pool
try {
  pool = createPool(loadConfig().databaseUrl)
  const files = await seed(pool, { log: (line) => console.log(line) })
  console.log(`${files.length} file seed dijalankan.`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await pool?.end()
}
