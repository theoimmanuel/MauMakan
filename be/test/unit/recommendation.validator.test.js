import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateSessionRequest, validateSurprise } from '../../src/validators/recommendation.validator.js'

const id = '6F9619FF-8B86-D011-B42D-00C04FC964FF'

test('recommendations and more need a session_id (uuid, lower-cased)', () => {
  assert.deepEqual(validateSessionRequest({ session_id: id }), { sessionId: id.toLowerCase() })
  for (const session_id of [undefined, null, 'abc', 123]) assert.throws(() => validateSessionRequest({ session_id }), /session_id/)
})

test('surprise: session_id and coordinates are optional; coordinates must be valid', () => {
  assert.deepEqual(validateSurprise({}), { sessionId: null, location: null })
  assert.deepEqual(validateSurprise({ lat: -7.7, lng: 110.3 }), { sessionId: null, location: { lat: -7.7, lng: 110.3 } })
  assert.deepEqual(validateSurprise({ session_id: id }), { sessionId: id.toLowerCase(), location: null })
  assert.throws(() => validateSurprise({ lat: -7.7 }), /Koordinat/)
  assert.throws(() => validateSurprise({ lat: 100, lng: 110 }), /Koordinat/)
  assert.throws(() => validateSurprise({ session_id: 'x' }), /session_id/)
})
