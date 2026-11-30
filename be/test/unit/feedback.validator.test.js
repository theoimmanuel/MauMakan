import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateChoice, validateFavorite, validateHistoryQuery, validateSwipe } from '../../src/validators/feedback.validator.js'

const sessionId = '3F9FAC2E-69BB-4C60-88C9-E70CF2E11C5A'
const placeId = 'ChIJN1t_tDeuEmsRUsoyG83frY4'

test('swipe accepts like/skip in any case and normalizes ids', () => {
  assert.deepEqual(validateSwipe({ session_id: sessionId, google_place_id: placeId, action: ' Like ' }),
    { sessionId: sessionId.toLowerCase(), googlePlaceId: placeId, action: 'like' })
  assert.equal(validateSwipe({ session_id: sessionId, google_place_id: placeId, action: 'SKIP' }).action, 'skip')
})

test('swipe rejects unknown actions, bad session ids, and unsafe place ids', () => {
  const valid = { session_id: sessionId, google_place_id: placeId, action: 'like' }
  for (const action of ['love', '', null, 1]) assert.throws(() => validateSwipe({ ...valid, action }), { status: 400, message: /action/ })
  for (const session_id of [undefined, 'abc', 123]) assert.throws(() => validateSwipe({ ...valid, session_id }), { status: 400, message: /session_id/ })
  for (const google_place_id of [undefined, '', 'a/b', '../x', 'a b', 'x'.repeat(256), 42]) {
    assert.throws(() => validateSwipe({ ...valid, google_place_id }), { status: 400, message: /google_place_id/ })
  }
})

test('choice and favorite need valid ids', () => {
  assert.deepEqual(validateChoice({ session_id: sessionId, google_place_id: placeId }), { sessionId: sessionId.toLowerCase(), googlePlaceId: placeId })
  assert.throws(() => validateChoice({ google_place_id: placeId }), { status: 400 })
  assert.deepEqual(validateFavorite({ google_place_id: placeId }), { googlePlaceId: placeId })
  assert.throws(() => validateFavorite({}), { status: 400 })
})

test('history query has paging defaults, bounds, and an optional session filter', () => {
  const query = (text) => validateHistoryQuery(new URLSearchParams(text))
  assert.deepEqual(query(''), { limit: 20, offset: 0, sessionId: null })
  assert.deepEqual(query(`limit=50&offset=40&session_id=${sessionId}`), { limit: 50, offset: 40, sessionId: sessionId.toLowerCase() })
  for (const text of ['limit=0', 'limit=51', 'limit=-1', 'limit=abc', 'limit=2.5', 'offset=-1', 'session_id=abc']) {
    assert.throws(() => query(text), { status: 400 }, text)
  }
})
