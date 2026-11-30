import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateRecommendationRequest } from '../../src/validators/recommendation.validator.js'

const id = '3F9FAC2E-69BB-4C60-88C9-E70CF2E11C5A'

test('accepts a session id (normalized to lowercase) or a text location', () => {
  assert.deepEqual(validateRecommendationRequest({ session_id: id }), { sessionId: id.toLowerCase() })
  assert.deepEqual(validateRecommendationRequest({ location: '  Sleman ' }), { location: 'Sleman' })
  assert.deepEqual(validateRecommendationRequest({ session_id: id, location: null }), { sessionId: id.toLowerCase() })
})

test('rejects missing, ambiguous, or malformed input', () => {
  for (const body of [{}, { session_id: null, location: null }]) {
    assert.throws(() => validateRecommendationRequest(body), { status: 400, message: /session_id/ })
  }
  assert.throws(() => validateRecommendationRequest({ session_id: id, location: 'Sleman' }), { status: 400, message: /bukan keduanya/ })
  for (const session_id of ['abc', 123, `${id}x`, '']) {
    assert.throws(() => validateRecommendationRequest({ session_id }), { status: 400, message: /session_id tidak valid/ })
  }
  for (const location of ['', '  ', 'x'.repeat(201), { lat: 1, lng: 2 }]) {
    assert.throws(() => validateRecommendationRequest({ location }), { status: 400, message: /1–200/ })
  }
})
