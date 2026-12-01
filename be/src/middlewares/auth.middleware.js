import { HttpError } from '../utils/httpError.js'

function readBearerToken(request) {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization ?? '')
  if (!match) throw new HttpError(401, 'Silakan login terlebih dahulu.')
  return match[1]
}

// Hanya memastikan format token; dipakai logout yang tetap sukses untuk token yang sudah dicabut.
export function requireToken() {
  return (request) => {
    request.token = readBearerToken(request)
  }
}

// Memasang request.user dari sesi yang masih berlaku.
export function requireAuth(authService) {
  return async (request) => {
    request.token = readBearerToken(request)
    request.user = await authService.findUserByToken(request.token)
  }
}
