import { requestPath } from '../utils/http.js'

// Path tanpa query string, tanpa header dan body.
export function requestLogger(logger) {
  return (request, response) => {
    const started = performance.now()
    response.once('finish', () => {
      logger.info('request', {
        method: request.method,
        path: requestPath(request),
        status: response.statusCode,
        durationMs: Math.round(performance.now() - started),
      })
    })
  }
}
