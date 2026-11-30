import { sendJson } from '../utils/http.js'
import { validatePreferenceSession } from '../validators/preference.validator.js'

export function createPreferenceSessionController(preferenceSessionService) {
  return {
    async create(request, response) {
      const input = validatePreferenceSession(request.body)
      sendJson(response, 201, { session: await preferenceSessionService.create(request.user, input) })
    },
  }
}
