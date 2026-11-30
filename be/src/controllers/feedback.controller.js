import { sendJson, sendNoContent } from '../utils/http.js'
import { requireGooglePlaceId } from '../validators/common.validator.js'
import { validateChoice, validateFavorite, validateHistoryQuery, validateSwipe } from '../validators/feedback.validator.js'

export function createSwipeController(swipeService) {
  return {
    async create(request, response) {
      sendJson(response, 200, { swipe: await swipeService.swipe(request.user, validateSwipe(request.body)) })
    },
  }
}

export function createHistoryController(historyService) {
  return {
    async list(request, response) {
      sendJson(response, 200, await historyService.list(request.user, validateHistoryQuery(request.query)))
    },
    async create(request, response) {
      sendJson(response, 201, { history: await historyService.choose(request.user, validateChoice(request.body)) })
    },
  }
}

export function createFavoriteController(favoriteService) {
  return {
    async list(request, response) {
      sendJson(response, 200, { favorites: await favoriteService.list(request.user) })
    },
    async create(request, response) {
      const { created, favorite } = await favoriteService.add(request.user, validateFavorite(request.body))
      sendJson(response, created ? 201 : 200, { favorite })
    },
    async remove(request, response) {
      await favoriteService.remove(request.user, requireGooglePlaceId(request.params.google_place_id))
      sendNoContent(response)
    },
  }
}
