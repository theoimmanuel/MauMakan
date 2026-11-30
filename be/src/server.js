import { loadConfig } from './config/env.js'
import { createLogger } from './utils/logger.js'
import { createPool } from './db/pool.js'
import { ping } from './repositories/health.repository.js'
import {
  createGooglePlacesClient, createGooglePlacesGeocoder, createGooglePlaceDetailsClient,
} from './clients/googlePlaces.client.js'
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
if (!config.googlePlacesApiKey) {
  logger.warn('GOOGLE_PLACES_API_KEY kosong; POST /recommendations dan lokasi teks di POST /sessions akan menjawab 503.')
}

const server = createApp(pool, {
  frontendOrigin: config.frontendOrigin,
  searchPlaces: createGooglePlacesClient({ apiKey: config.googlePlacesApiKey }),
  geocode: createGooglePlacesGeocoder({ apiKey: config.googlePlacesApiKey }),
  getPlaceDetails: createGooglePlaceDetailsClient({ apiKey: config.googlePlacesApiKey }),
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
