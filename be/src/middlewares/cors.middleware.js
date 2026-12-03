import { HttpError } from '../utils/httpError.js'

// Hanya origin frontend yang diizinkan. Request tanpa Origin (curl, health check) tetap lolos.
export function cors({ origin: allowedOrigin }) {
  return (request, response) => {
    response.setHeader('Vary', 'Origin')
    const origin = request.headers.origin
    if (origin && origin !== allowedOrigin) throw new HttpError(403, 'Origin tidak diizinkan.')
    if (origin) response.setHeader('Access-Control-Allow-Origin', origin)
    if (request.method === 'OPTIONS') {
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      response.writeHead(204)
      response.end()
    }
  }
}
