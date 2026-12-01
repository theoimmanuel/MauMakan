import { createServer } from 'node:http'
import { createNominatimGeocoder } from './clients/nominatim.client.js'
import { createEmbedder } from './ai/embedding.js'
import { logger as defaultLogger } from './utils/logger.js'
import { createRouter } from './routes/index.js'
import { requestLogger } from './middlewares/requestLogger.middleware.js'
import { securityHeaders } from './middlewares/security.middleware.js'
import { cors } from './middlewares/cors.middleware.js'
import { handleError } from './middlewares/error.middleware.js'

// Perakit: middleware global → router → satu penanganan error.
// embedder bawaan nonaktif (tes tidak memuat model); server.js memberikan embedder sungguhan.
export function createApp(pool, {
  frontendOrigin = 'http://localhost:5173',
  rateLimit = 30,
  recommendationRateLimit,
  geocode = createNominatimGeocoder(),
  embedder = createEmbedder({ model: 'disabled/none', dim: 1, enabled: false }),
  logger = defaultLogger,
  random = Math.random,
} = {}) {
  const middlewares = [requestLogger(logger), securityHeaders(), cors({ origin: frontendOrigin })]
  const router = createRouter({ pool, geocode, embedder, rateLimit, recommendationRateLimit, logger, random })

  const server = createServer(async (request, response) => {
    try {
      for (const middleware of middlewares) {
        await middleware(request, response)
        if (response.writableEnded) return
      }
      await router(request, response)
    } catch (error) {
      handleError(error, request, response, logger)
    }
  })
  // Batas waktu agar koneksi lambat/menggantung tidak menahan server.
  server.headersTimeout = 20_000
  server.requestTimeout = 30_000
  server.routes = router.routes
  return server
}
