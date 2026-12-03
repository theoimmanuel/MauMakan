// Error yang aman ditampilkan ke klien. Ditangani di middlewares/error.middleware.js.
export class HttpError extends Error {
  constructor(status, message, { headers } = {}) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.headers = headers ?? {}
  }
}
