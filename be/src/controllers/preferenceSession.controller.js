import { sendJson } from '../utils/http.js'
import { validatePreferenceSession } from '../validators/preference.validator.js'

export function createPreferenceSessionController(preferenceSessionService) {
  return {
    // 201 { session_id } (kontrak bagian 4). Teks bebas tidak dikembalikan dan tidak dicatat ke log.
    async create(request, response) {
      const session = await preferenceSessionService.create(request.user, validatePreferenceSession(request.body))
      sendJson(response, 201, { session_id: session.id })
    },
  }
}
