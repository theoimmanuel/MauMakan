import { HttpError } from '../utils/httpError.js'

const MAX_BODY_BYTES = 16384

// Mengisi request.body dengan objek JSON. Menolak media type lain, JSON rusak, dan body besar.
export function jsonBody() {
  return async (request) => {
    if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
      throw new HttpError(415, 'Gunakan Content-Type application/json.')
    }
    let length = 0
    const chunks = []
    for await (const chunk of request) {
      length += chunk.length
      if (length > MAX_BODY_BYTES) throw new HttpError(413, 'Data permintaan terlalu besar.')
      chunks.push(chunk)
    }
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
      request.body = body
    } catch {
      throw new HttpError(400, 'JSON tidak valid.')
    }
  }
}
