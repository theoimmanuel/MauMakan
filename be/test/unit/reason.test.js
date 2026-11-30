import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildReason, formatDistance, FALLBACK_REASON } from '../../src/ai/reason.js'
import { scorePlace } from '../../src/ai/scoring.js'

const place = (overrides = {}) => ({
  id: 'p', name: 'Warung', category: 'Restoran', rating: null, userRatingCount: null,
  priceLevel: null, distanceMeters: null, foods: [], ...overrides,
})
const reasonFor = (p, prefs = {}) => buildReason(scorePlace(p, prefs).breakdown)

test('names the two strongest components with real data', () => {
  const p = place({ distanceMeters: 350, rating: 4.7, userRatingCount: 1250,
    foods: [{ id: 'f', name: 'Ayam Geprek', mood_tag: 'pedas', price: 18000, price_min: null, price_max: null }] })
  assert.equal(reasonFor(p, { budget_max: 25000, food_type: 'pedas' }),
    'Direkomendasikan karena harganya masuk budget (Rp 18.000) dan jaraknya dekat, 350 m dari lokasimu.')
})

test('describes taste, rating, mood, and budget fit in Indonesian', () => {
  assert.match(reasonFor(place({ foods: [{ id: 'f', name: 'Seblak', mood_tag: 'pedas', price: null }] }), { food_type: 'pedas' }),
    /ada menu pedas seperti Seblak/)
  assert.match(reasonFor(place({ name: 'Kopi Klotok' }), { food_type: 'ringan' }), /cocok untuk selera ringan/)
  assert.match(reasonFor(place({ rating: 4.8, userRatingCount: 2300 })), /ratingnya 4,8 dari 2\.300 ulasan/)
  assert.match(reasonFor(place({ rating: 4.6, userRatingCount: 40 }), { mood: 'pengen_unik' }), /jarang diketahui/)
  assert.match(reasonFor(place({ foods: [{ id: 'f', name: 'Es Teh', mood_tag: 'manis', price: 4000 }] }), { budget_min: 15000, budget_max: 30000 }),
    /harganya hemat \(Rp 4\.000\)/)
  assert.match(reasonFor(place({ foods: [{ id: 'f', name: 'A', price: 22000 }, { id: 'g', name: 'B', price: 30000 }] }), { budget_max: 20000 }),
    /sedikit di atas budget \(Rp 22\.000–30\.000\)/)
})

test('never cites neutral (no data) or weak components; falls back to a generic sentence', () => {
  assert.equal(reasonFor(place()), FALLBACK_REASON)
  assert.equal(reasonFor(place({ distanceMeters: 15000, rating: 2.1, userRatingCount: 300 })), FALLBACK_REASON)
  const noRating = reasonFor(place({ distanceMeters: 200 }), { budget_max: 20000 })
  assert.doesNotMatch(noRating, /rating|budget/)
})

test('formats distances for people', () => {
  assert.equal(formatDistance(0), '10 m')
  assert.equal(formatDistance(347), '350 m')
  assert.equal(formatDistance(1000), '1,0 km')
  assert.equal(formatDistance(2349), '2,3 km')
})
