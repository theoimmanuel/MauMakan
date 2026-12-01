import { sendJson } from '../utils/http.js'
import { validateSessionRequest, validateSurprise } from '../validators/recommendation.validator.js'

export function createRecommendationController(recommendationService) {
  return {
    async create(request, response) {
      sendJson(response, 200, await recommendationService.recommend(request.user, validateSessionRequest(request.body)))
    },

    async more(request, response) {
      sendJson(response, 200, await recommendationService.more(request.user, validateSessionRequest(request.body)))
    },

    async surprise(request, response) {
      sendJson(response, 200, await recommendationService.surprise(request.user, validateSurprise(request.body)))
    },
  }
}
