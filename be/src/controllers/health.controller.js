import { sendJson } from '../utils/http.js'

export function createHealthController(healthService) {
  return {
    async show(request, response) {
      const { healthy, database } = await healthService.check()
      sendJson(response, healthy ? 200 : 503, { status: healthy ? 'ok' : 'error', database })
    },
  }
}
