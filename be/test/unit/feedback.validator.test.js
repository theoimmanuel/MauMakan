import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateChoice, validateFavorite, validateHistoryQuery, validateSwipe } from '../../src/validators/feedback.validator.js'

const id = '6F9619FF-8B86-D011-B42D-00C04FC964FF'

test('swipe takes item_id and like/skip in any case', () => {
  assert.deepEqual(validateSwipe({ item_id: id, action: ' LIKE ' }), { itemId: id.toLowerCase(), action: 'like' })
  assert.deepEqual(validateSwipe({ item_id: id, action: 'skip' }), { itemId: id.toLowerCase(), action: 'skip' })
})

test('swipe rejects unknown actions and bad item ids', () => {
  assert.throws(() => validateSwipe({ item_id: id, action: 'love' }), /like atau skip/)
  for (const item_id of [undefined, 'abc', 981]) assert.throws(() => validateSwipe({ item_id, action: 'like' }), /item_id/)
})

test('choice needs item_id; favorite needs place_id', () => {
  assert.deepEqual(validateChoice({ item_id: id }), { itemId: id.toLowerCase() })
  assert.deepEqual(validateFavorite({ place_id: id }), { placeId: id.toLowerCase() })
  assert.throws(() => validateChoice({}), /item_id/)
  assert.throws(() => validateFavorite({ google_place_id: 'ChIJabc' }), /place_id/)
})

test('history query: defaults, bounds, optional session filter', () => {
  assert.deepEqual(validateHistoryQuery(new URLSearchParams()), { limit: 20, offset: 0, sessionId: null })
  assert.deepEqual(validateHistoryQuery(new URLSearchParams({ limit: '5', offset: '10', session_id: id })),
    { limit: 5, offset: 10, sessionId: id.toLowerCase() })
  assert.throws(() => validateHistoryQuery(new URLSearchParams({ limit: '0' })), /limit/)
  assert.throws(() => validateHistoryQuery(new URLSearchParams({ limit: '51' })), /limit/)
  assert.throws(() => validateHistoryQuery(new URLSearchParams({ session_id: 'x' })), /session_id/)
})
