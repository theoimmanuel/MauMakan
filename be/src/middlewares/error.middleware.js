import { HttpError } from '../utils/httpError.js'
import { requestPath, sendJson } from '../utils/http.js'

// Satu-satunya tempat yang mengubah error menjadi respons HTTP.
export function handleError(error, request, response, logger) {
  if (response.headersSent) {
    logger.error('Error after response started', { path: requestPath(request), error: error.code ?? error.name })
    response.destroy()
    return
  }
  if (error instanceof HttpError) {
    for (const [name, value] of Object.entries(error.headers)) response.setHeader(name, value)
    sendJson(response, error.status, { message: error.message })
    return
  }
  // Hanya kode/nama error: jangan log payload, password, token, atau connection string.
  logger.error('Unhandled error', { method: request.method, path: requestPath(request), error: error.code ?? error.name })
  sendJson(response, 500, { message: 'Terjadi kesalahan server. Silakan coba lagi.' })
}
