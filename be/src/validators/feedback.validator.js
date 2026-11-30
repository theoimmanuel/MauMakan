import { HttpError } from '../utils/httpError.js'
import { isMissing, queryInteger, requireGooglePlaceId, requireUuid } from './common.validator.js'

export const SWIPE_ACTIONS = ['like', 'skip']
export const HISTORY_PAGE = { fallback: 20, min: 1, max: 50 }

// POST /swipes { session_id, google_place_id, action: 'like' | 'skip' }
export function validateSwipe(body) {
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : ''
  if (!SWIPE_ACTIONS.includes(action)) throw new HttpError(400, 'action harus like atau skip.')
  return {
    sessionId: requireUuid(body.session_id, 'session_id'),
    googlePlaceId: requireGooglePlaceId(body.google_place_id),
    action,
  }
}

// POST /history { session_id, google_place_id } — tempat yang akhirnya dipilih.
export function validateChoice(body) {
  return {
    sessionId: requireUuid(body.session_id, 'session_id'),
    googlePlaceId: requireGooglePlaceId(body.google_place_id),
  }
}

// GET /history?limit=20&offset=0&session_id=...
export function validateHistoryQuery(params) {
  const sessionId = params.get('session_id')
  return {
    limit: queryInteger(params, 'limit', HISTORY_PAGE),
    offset: queryInteger(params, 'offset', { fallback: 0, min: 0, max: 10_000 }),
    sessionId: isMissing(sessionId) || sessionId === '' ? null : requireUuid(sessionId, 'session_id'),
  }
}

// POST /favorites { google_place_id }
export function validateFavorite(body) {
  return { googlePlaceId: requireGooglePlaceId(body.google_place_id) }
}
