import { HttpError } from '../utils/httpError.js'
import { createAuthService } from '../services/auth.service.js'
import { createRecommendationService } from '../services/recommendation.service.js'
import { createHealthService } from '../services/health.service.js'
import { createPreferenceSessionService } from '../services/preferenceSession.service.js'
import { createSwipeService } from '../services/swipe.service.js'
import { createHistoryService } from '../services/history.service.js'
import { createFavoriteService } from '../services/favorite.service.js'
import { createStatsService } from '../services/stats.service.js'
import { createAuthController } from '../controllers/auth.controller.js'
import { createRecommendationController } from '../controllers/recommendation.controller.js'
import { createHealthController } from '../controllers/health.controller.js'
import { createPreferenceSessionController } from '../controllers/preferenceSession.controller.js'
import {
  createFavoriteController, createHistoryController, createStatsController, createSwipeController,
} from '../controllers/feedback.controller.js'
import { createRateLimiter } from '../middlewares/rateLimit.middleware.js'
import { jsonBody } from '../middlewares/body.middleware.js'
import { requireAuth, requireToken } from '../middlewares/auth.middleware.js'

// Swipe cepat wajar terjadi; kuota umpan balik = 4 × kuota dasar (default 120 per menit per IP).
export const FEEDBACK_LIMIT_MULTIPLIER = 4
// /recommendations* memakai CPU (embedding): kuota = 1/3 kuota dasar (default 10 per menit per IP).
export const RECOMMENDATION_LIMIT_DIVISOR = 3

// Peta URL → [middleware route..., controller]. Tambahkan endpoint baru di sini
// dan di docs/openapi.yaml (dicek oleh test/unit/openapi.test.js).
export function createRouter({ pool, geocode, embedder, rateLimit, recommendationRateLimit, logger, random }) {
  const authService = createAuthService({ pool })
  const auth = createAuthController(authService)
  const preferenceSessionService = createPreferenceSessionService({ pool, geocode })
  const preferenceSessions = createPreferenceSessionController(preferenceSessionService)
  const recommendations = createRecommendationController(createRecommendationService({
    pool, preferenceSessions: preferenceSessionService, embedder, logger, random,
  }))
  const health = createHealthController(createHealthService({ pool, embedder }))
  const swipes = createSwipeController(createSwipeService({ pool }))
  const history = createHistoryController(createHistoryService({ pool, preferenceSessions: preferenceSessionService }))
  const favorites = createFavoriteController(createFavoriteService({ pool }))
  const stats = createStatsController(createStatsService({ pool }))

  // Register, login, dan guest berbagi satu kuota per IP; sesi (geocoding Nominatim) punya kuota sendiri.
  const credentialLimit = createRateLimiter({ limit: rateLimit })
  const sessionLimit = createRateLimiter({ limit: rateLimit })
  const recommendationLimit = createRateLimiter({
    limit: recommendationRateLimit ?? Math.max(1, Math.ceil(rateLimit / RECOMMENDATION_LIMIT_DIVISOR)),
  })
  // Like/Skip, pilihan, favorit, riwayat, statistik: murah, tetapi tetap dibatasi agar tidak bisa dibanjiri.
  const feedbackLimit = createRateLimiter({ limit: rateLimit * FEEDBACK_LIMIT_MULTIPLIER })
  const authenticated = requireAuth(authService)
  const json = jsonBody()

  const routes = [
    ['GET', '/health', health.show],
    ['POST', '/auth/register', credentialLimit, json, auth.register],
    ['POST', '/auth/login', credentialLimit, json, auth.login],
    ['POST', '/auth/guest', credentialLimit, json, auth.guest],
    ['GET', '/auth/me', authenticated, auth.me],
    ['POST', '/auth/logout', requireToken(), auth.logout],
    ['POST', '/sessions', sessionLimit, json, authenticated, preferenceSessions.create],
    ['POST', '/recommendations', recommendationLimit, json, authenticated, recommendations.create],
    ['POST', '/recommendations/more', recommendationLimit, json, authenticated, recommendations.more],
    ['POST', '/recommendations/surprise', recommendationLimit, json, authenticated, recommendations.surprise],
    ['POST', '/swipes', feedbackLimit, json, authenticated, swipes.create],
    ['GET', '/history', feedbackLimit, authenticated, history.list],
    ['POST', '/history', feedbackLimit, json, authenticated, history.create],
    ['GET', '/favorites', feedbackLimit, authenticated, favorites.list],
    ['POST', '/favorites', feedbackLimit, json, authenticated, favorites.create],
    ['DELETE', '/favorites/:place_id', feedbackLimit, authenticated, favorites.remove],
    ['GET', '/stats', feedbackLimit, authenticated, stats.show],
  ].map(([method, path, ...handlers]) => ({ method, path, pattern: path.split('/'), handlers }))

  // Segmen ":nama" menjadi request.params.nama.
  function match(route, segments) {
    if (route.pattern.length !== segments.length) return null
    const params = {}
    for (const [index, part] of route.pattern.entries()) {
      if (part.startsWith(':')) {
        try {
          params[part.slice(1)] = decodeURIComponent(segments[index])
        } catch {
          return null
        }
      } else if (part !== segments[index]) {
        return null
      }
    }
    return params
  }

  async function route(request, response) {
    const url = new URL(request.url, 'http://localhost')
    const segments = url.pathname.split('/')
    let found = null
    for (const candidate of routes) {
      const params = candidate.method === request.method ? match(candidate, segments) : null
      if (params) {
        found = { route: candidate, params }
        break
      }
    }
    if (!found) throw new HttpError(404, 'Endpoint tidak ditemukan.')
    request.params = found.params
    request.query = url.searchParams
    for (const handler of found.route.handlers) {
      await handler(request, response)
      if (response.writableEnded) return
    }
  }
  // Daftar endpoint untuk dokumentasi dan tes.
  route.routes = routes.map(({ method, path }) => ({ method, path }))
  return route
}
