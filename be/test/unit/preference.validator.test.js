import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validatePreferenceSession, FOOD_TYPES, MOODS, QUERY_TEXT_MAX } from '../../src/validators/preference.validator.js'

const coords = { lat: -7.7829, lng: 110.3671 }

test('accepts the full search contract with browser coordinates', () => {
  assert.deepEqual(validatePreferenceSession({
    mode: 'search', budget_max: 25000, food_type: 'makanan_berat', mood: ['berkuah', 'gurih'],
    query_text: '  capek habis kuliah,   pengen yang hangat ', radius_km: 3, ...coords, location_text: null,
  }), {
    mode: 'search', budgetMax: 25000, foodType: 'makanan_berat', mood: ['berkuah', 'gurih'],
    queryText: 'capek habis kuliah, pengen yang hangat', radiusKm: 3, location: coords,
  })
})

test('mode defaults to search; untouched sliders (null) stay null; location text is trimmed', () => {
  assert.deepEqual(validatePreferenceSession({ mood: ['pedas'], budget_max: null, radius_km: null, location_text: '  Sleman ' }), {
    mode: 'search', budgetMax: null, foodType: null, mood: ['pedas'], queryText: null, radiusKm: null, location: { text: 'Sleman' },
  })
})

test('search needs a mood or query_text (either one is enough)', () => {
  assert.throws(() => validatePreferenceSession({ ...coords }), /mood atau/)
  assert.throws(() => validatePreferenceSession({ ...coords, mood: [], query_text: '   ' }), /mood atau/)
  assert.equal(validatePreferenceSession({ ...coords, query_text: 'yang anget' }).queryText, 'yang anget')
  assert.deepEqual(validatePreferenceSession({ ...coords, mood: 'Gurih' }).mood, ['gurih'])
})

test('query_text is at most 200 characters after trimming', () => {
  assert.equal(validatePreferenceSession({ ...coords, query_text: ` ${'a'.repeat(QUERY_TEXT_MAX)} ` }).queryText.length, 200)
  assert.throws(() => validatePreferenceSession({ ...coords, query_text: 'a'.repeat(201) }), /200 karakter/)
  assert.throws(() => validatePreferenceSession({ ...coords, query_text: 42 }), /query_text/)
})

test('food type and mood come from config/tags.js and accept frontend labels', () => {
  const result = validatePreferenceSession({ food_type: ' Makanan Berat ', mood: ['Pedas', 'Berkuah', 'pedas'], ...coords })
  assert.equal(result.foodType, 'makanan_berat')
  assert.deepEqual(result.mood, ['pedas', 'berkuah'], 'mood unik, urutan seperti dikirim')
  for (const foodType of FOOD_TYPES) assert.equal(validatePreferenceSession({ food_type: foodType, mood: ['pedas'], ...coords }).foodType, foodType)
  assert.deepEqual(validatePreferenceSession({ mood: MOODS, ...coords }).mood, MOODS)
  assert.throws(() => validatePreferenceSession({ food_type: 'nasi', mood: ['pedas'], ...coords }), /food_type/)
  assert.throws(() => validatePreferenceSession({ mood: ['hangat'], ...coords }), /mood/)
  assert.throws(() => validatePreferenceSession({ mood: [...MOODS, 'pedas'], ...coords }), /paling banyak/)
})

test('search needs a valid location: lat+lng or location_text', () => {
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'] }), /Lokasi wajib/)
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'], location_text: '   ' }), /Lokasi wajib/)
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'], lat: -7.7 }), /Koordinat/)
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'], lat: 'x', lng: 110 }), /Koordinat/)
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'], location_text: 'a'.repeat(201) }), /1–200/)
  assert.throws(() => validatePreferenceSession({ mood: ['pedas'], location_text: 5 }), /location_text/)
  assert.deepEqual(validatePreferenceSession({ mood: ['pedas'], ...coords, location_text: 'diabaikan' }).location, coords, 'koordinat menang')
})

test('budget and radius are whole numbers within range', () => {
  for (const budget_max of [-1, 1.5, '25000', 1_000_001]) {
    assert.throws(() => validatePreferenceSession({ budget_max, mood: ['pedas'], ...coords }), /budget_max/)
  }
  for (const radius_km of [0, 11, 2.5, '3']) {
    assert.throws(() => validatePreferenceSession({ radius_km, mood: ['pedas'], ...coords }), /radius_km/)
  }
})

test('surprise mode: everything optional, preferences ignored, location kept', () => {
  assert.deepEqual(validatePreferenceSession({ mode: 'surprise' }), {
    mode: 'surprise', budgetMax: null, foodType: null, mood: null, queryText: null, radiusKm: null, location: null,
  })
  const withLocation = validatePreferenceSession({ mode: 'surprise', ...coords, radius_km: 4, mood: ['pedas'], query_text: 'x' })
  assert.deepEqual(withLocation.location, coords)
  assert.equal(withLocation.radiusKm, 4)
  assert.equal(withLocation.mood, null)
  assert.throws(() => validatePreferenceSession({ mode: 'preference' }), /mode/)
})
