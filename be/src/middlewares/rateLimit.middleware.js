import { HttpError } from '../utils/httpError.js'

// Penghitung di memori satu proses: cukup untuk satu instans server.
// Satu limiter = satu kelompok kuota; pakai instans yang sama untuk route yang berbagi kuota.
export function createRateLimiter({ limit, windowMs = 60_000 }) {
  const attempts = new Map()
  return (request) => {
    const now = Date.now()
    for (const [key, value] of attempts) {
      if (value.until <= now) attempts.delete(key)
    }
    const forwarded = request.headers?.['x-forwarded-for']?.split(',')[0]?.trim()
    const key = forwarded || request.socket.remoteAddress
    const attempt = attempts.get(key) ?? { count: 0, until: now + windowMs }
    attempts.set(key, attempt)
    if (++attempt.count > limit) {
      throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi sebentar.', {
        headers: { 'Retry-After': String(Math.ceil((attempt.until - now) / 1000)) },
      })
    }
  }
}
