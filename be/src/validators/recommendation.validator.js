import { HttpError } from '../utils/httpError.js'
import { UUID, isMissing, requireGooglePlaceId, requireUuid } from './common.validator.js'

// { session_id } → pakai koordinat sesi dari POST /sessions (jalur utama).
// { location: 'teks' } → jalur lama untuk frontend yang belum memakai /sessions.
export function validateRecommendationRequest(body) {
  const hasSession = !isMissing(body.session_id)
  const hasLocation = !isMissing(body.location)
  if (hasSession && hasLocation) throw new HttpError(400, 'Kirim session_id atau location, bukan keduanya.')
  if (hasSession) {
    if (typeof body.session_id !== 'string' || !UUID.test(body.session_id)) {
      throw new HttpError(400, 'session_id tidak valid.')
    }
    return { sessionId: body.session_id.toLowerCase() }
  }
  if (hasLocation) {
    const text = typeof body.location === 'string' ? body.location.trim() : ''
    if (!text || text.length > 200) throw new HttpError(400, 'Isi lokasi pencarian dengan 1–200 karakter.')
    return { location: text }
  }
  throw new HttpError(400, 'Kirim session_id dari POST /sessions, atau location berupa teks.')
}

// POST /recommendations/next { session_id, google_place_id } — "Bukan ini" untuk tempat yang sedang ditampilkan.
export function validateNext(body) {
  return { sessionId: requireUuid(body.session_id, 'session_id'), googlePlaceId: requireGooglePlaceId(body.google_place_id) }
}

// POST /recommendations/surprise { session_id } — sesi dari POST /sessions (biasanya mode surprise).
export function validateSurprise(body) {
  return { sessionId: requireUuid(body.session_id, 'session_id') }
}
