export function sendJson(response, status, data) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.writeHead(status)
  response.end(JSON.stringify(data))
}

export function requestPath(request) {
  return new URL(request.url, 'http://localhost').pathname
}

export function sendNoContent(response) {
  response.removeHeader('Content-Type')
  response.writeHead(204)
  response.end()
}
