import { HttpError } from '../utils/httpError.js'
import { isMissing, queryInteger, requireUuid } from './common.validator.js'

export const SWIPE_ACTIONS = ['like', 'skip']
export const HISTORY_PAGE = { fallback: 20, min: 1, max: 50 }

// POST /swipes { item_id, action: 'like' | 'skip' }
export function validateSwipe(body) {
  const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : ''
  if (!SWIPE_ACTIONS.includes(action)) throw new HttpError(400, 'action harus like atau skip.')
  return { itemId: requireUuid(body.item_id, 'item_id'), action }
}

// POST /history { item_id } — tempat yang akhirnya dipilih (mis. membuka rute).
export function validateChoice(body) {
  return { itemId: requireUuid(body.item_id, 'item_id') }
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

// POST /favorites { place_id }
export function validateFavorite(body) {
  return { placeId: requireUuid(body.place_id, 'place_id') }
}
