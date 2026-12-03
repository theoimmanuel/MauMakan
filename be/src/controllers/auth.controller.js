import { sendJson } from '../utils/http.js'
import { validateCredentials } from '../validators/auth.validator.js'

export function createAuthController(authService) {
  return {
    async register(request, response) {
      const input = validateCredentials(request.body, { register: true })
      sendJson(response, 201, await authService.register(input))
    },

    async login(request, response) {
      const input = validateCredentials(request.body)
      sendJson(response, 200, await authService.login(input))
    },

    async guest(request, response) {
      sendJson(response, 201, await authService.loginAsGuest())
    },

    me(request, response) {
      sendJson(response, 200, { user: request.user })
    },

    async logout(request, response) {
      await authService.logout(request.token)
      sendJson(response, 200, { message: 'Berhasil keluar.' })
    },
  }
}
