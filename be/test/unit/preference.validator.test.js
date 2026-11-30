import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validatePreferenceSession, FOOD_TYPES, MOODS } from '../../src/validators/preference.validator.js'

const coords = { lat: -7.7829, lng: 110.3671 }

test('accepts full preferences with browser coordinates', () => {
  assert.deepEqual(validatePreferenceSession({
    budget_min: 10000, budget_max: 25000, food_type: 'pedas', mood: 'santai', location: { ...coords, accuracy: 20 },
  }), { mode: 'preference', budgetMin: 10000, budgetMax: 25000, foodType: 'pedas', mood: 'santai', location: coords })
})

test('everything except location is optional; location text is trimmed', () => {
  assert.deepEqual(validatePreferenceSession({ location: '  Sleman, Yogyakarta ' }),
    { mode: 'preference', budgetMin: null, budgetMax: null, foodType: null, mood: null, location: { text: 'Sleman, Yogyakarta' } })
})

test('food type and mood accept frontend labels and normalize them', () => {
  const result = validatePreferenceSession({ food_type: ' Pedas ', mood: 'Laper Banget', location: coords })
  assert.equal(result.foodType, 'pedas')
  assert.equal(result.mood, 'laper_banget')
  for (const foodType of FOOD_TYPES) assert.equal(validatePreferenceSession({ food_type: foodType, location: coords }).foodType, foodType)
  for (const mood of MOODS) assert.equal(validatePreferenceSession({ mood, location: coords }).mood, mood)
})

test('rejects food types and moods outside the allowed lists', () => {
  for (const food_type of ['gurih', '', 'pedas,manis', ['pedas'], 1]) {
    assert.throws(() => validatePreferenceSession({ food_type, location: coords }), { status: 400, message: /food_type/ })
  }
  for (const mood of ['senang', 'laper', ['santai']]) {
    assert.throws(() => validatePreferenceSession({ mood, location: coords }), { status: 400, message: /mood/ })
  }
})

test('budget must be whole Rupiah numbers within range, min <= max', () => {
  assert.equal(validatePreferenceSession({ budget_max: 0, location: coords }).budgetMax, 0)
  assert.equal(validatePreferenceSession({ budget_max: 1_000_000, location: coords }).budgetMax, 1_000_000)
  for (const value of ['25000', 2500.5, -1, 1_000_001, NaN, true, {}]) {
    assert.throws(() => validatePreferenceSession({ budget_max: value, location: coords }), { status: 400, message: /budget_max/ })
    assert.throws(() => validatePreferenceSession({ budget_min: value, location: coords }), { status: 400, message: /budget_min/ })
  }
  assert.throws(() => validatePreferenceSession({ budget_min: 30000, budget_max: 20000, location: coords }), { status: 400, message: /lebih besar/ })
  assert.doesNotThrow(() => validatePreferenceSession({ budget_min: 20000, budget_max: 20000, location: coords }))
})

test('location is required in preference mode and must be valid', () => {
  assert.throws(() => validatePreferenceSession({}), { status: 400, message: /Lokasi wajib/ })
  assert.throws(() => validatePreferenceSession({ location: null }), { status: 400 })
  for (const location of ['', '   ', 'x'.repeat(201)]) {
    assert.throws(() => validatePreferenceSession({ location }), { status: 400, message: /1–200/ })
  }
  for (const location of [{ lat: 91, lng: 0 }, { lat: '-7.7', lng: '110.3' }, { latitude: -7.7, longitude: 110.3 }, [-7.7, 110.3], 123]) {
    assert.throws(() => validatePreferenceSession({ location }), { status: 400, message: /Koordinat/ })
  }
})

test('surprise mode needs no preferences and location is optional', () => {
  assert.deepEqual(validatePreferenceSession({ mode: 'surprise' }),
    { mode: 'surprise', budgetMin: null, budgetMax: null, foodType: null, mood: null, location: null })
  assert.deepEqual(validatePreferenceSession({ mode: 'surprise', location: coords }).location, coords)
  assert.throws(() => validatePreferenceSession({ mode: 'surprise', food_type: 'pedas', budget_max: 10000 }),
    { status: 400, message: /food_type/ })
  assert.throws(() => validatePreferenceSession({ mode: 'acak' }), { status: 400, message: /mode/ })
})
