import { HttpError } from '../utils/httpError.js'
import { isMissing, requireUuid } from './common.validator.js'
import { isValidCoordinate } from '../utils/geo.js'

// POST /recommendations { session_id } dan POST /recommendations/more { session_id }
export function validateSessionRequest(body) {
  return { sessionId: requireUuid(body.session_id, 'session_id') }
}

// POST /recommendations/surprise { session_id?, lat?, lng? } — semuanya opsional.
export function validateSurprise(body) {
  const sessionId = isMissing(body.session_id) ? null : requireUuid(body.session_id, 'session_id')
  if (isMissing(body.lat) && isMissing(body.lng)) return { sessionId, location: null }
  const location = { lat: body.lat, lng: body.lng }
  if (!isValidCoordinate(location)) throw new HttpError(400, 'Koordinat tidak valid: lat -90..90 dan lng -180..180 berupa angka.')
  return { sessionId, location }
}
