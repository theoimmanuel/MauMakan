import { loadConfig } from './config/env.js'
import { createLogger } from './utils/logger.js'
import { createPool } from './db/pool.js'
import { ping } from './repositories/health.repository.js'
import { createNominatimGeocoder } from './clients/nominatim.client.js'
import { createEmbedder } from './ai/embedding.js'
import { createApp } from './app.js'

let config
try {
  config = loadConfig()
} catch (error) {
  console.error(`${error.message}\nLihat be/.env.example.`)
  process.exit(1)
}

const logger = createLogger({ level: config.logLevel })
const pool = createPool(config.databaseUrl, logger)
await ping(pool)

const embedder = createEmbedder({
  model: config.embeddingModel, dim: config.embeddingDim, cacheDir: config.modelCacheDir, enabled: config.aiEnabled,
})
if (config.aiEnabled) {
  // Warm-up: muat model saat start agar permintaan pertama tidak lambat. Server tetap melayani selama memuat;
  // bila gagal, rekomendasi jalan tanpa kemiripan makna dan pemuatan dicoba lagi pada permintaan berikutnya.
  const started = performance.now()
  embedder.load()
    .then(() => logger.info('Model embedding siap', { model: config.embeddingModel, ms: Math.round(performance.now() - started) }))
    .catch((error) => logger.warn('Model embedding gagal dimuat', { model: config.embeddingModel, error: error?.name }))
} else {
  logger.warn('AI_ENABLED=false: rekomendasi tanpa kemiripan makna.')
}

const server = createApp(pool, {
  frontendOrigin: config.frontendOrigin,
  geocode: createNominatimGeocoder(),
  embedder,
  logger,
})
server.listen(config.port, config.host, () => {
  logger.info(`MauMakan API: http://${config.host}:${config.port}`)
})
// Error yang lolos dari handler: catat kode/namanya saja, lalu berhenti agar platform me-restart proses.
process.on('unhandledRejection', (error) => logger.error('Unhandled rejection', { error: error?.code ?? error?.name }))
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error?.code ?? error?.name })
  process.exit(1)
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => { await pool.end() }))
}
