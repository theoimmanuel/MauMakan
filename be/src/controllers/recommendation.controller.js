import { sendJson } from '../utils/http.js'
import { validateNext, validateRecommendationRequest, validateSurprise } from '../validators/recommendation.validator.js'

export function createRecommendationController(recommendationService) {
  return {
    async create(request, response) {
      const input = validateRecommendationRequest(request.body)
      const { sessionId, places, alternatives } = await recommendationService.recommend(request.user, input)
      sendJson(response, 200, { session_id: sessionId, places, alternatives })
    },

    async next(request, response) {
      sendJson(response, 200, await recommendationService.next(request.user, validateNext(request.body)))
    },

    async surprise(request, response) {
      const { sessionId, ...result } = await recommendationService.surprise(request.user, validateSurprise(request.body))
      sendJson(response, 200, { session_id: sessionId, ...result })
    },
  }
}
