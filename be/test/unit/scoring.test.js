import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  budgetScore, chipScore, COMPONENTS, distanceScore, effectiveWeights, lowestPrice, NEUTRAL, scorePlace, WEIGHTS,
} from '../../src/ai/scoring.js'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`)

test('initial weights from config/aiWeights.json: similarity is the largest, rating is 0, sum is 1', () => {
  assert.deepEqual({ ...WEIGHTS }, { budget: 0.15, distance: 0.2, similarity: 0.45, rating: 0, chip: 0.2 })
  close(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 1)
})

test('budget: 1 within budget, linear down to 0 at budget × 1.3, neutral when price or budget is unknown', () => {
  assert.equal(budgetScore({ price_min: 20000 }, 25000), 1)
  assert.equal(budgetScore({ price_min: 25000 }, 25000), 1)
  close(budgetScore({ price_min: 28750 }, 25000), 0.5)
  assert.equal(budgetScore({ price_min: 32500 }, 25000), 0)
  assert.equal(budgetScore({ price_min: 50000 }, 25000), 0)
  assert.equal(budgetScore({ price_min: null }, 25000), NEUTRAL, 'harga tidak diketahui = netral')
  assert.equal(budgetScore({ price_min: 50000 }, null), NEUTRAL, 'tanpa budget = netral')
})

test('price falls back to local menu prices when the place has no price', () => {
  assert.equal(lowestPrice({ price_min: null, menu: [{ price: 15000 }, { price: 12000 }, { price: null }] }), 12000)
  assert.equal(lowestPrice({ price_min: 9000, menu: [{ price: 5000 }] }), 9000)
  assert.equal(lowestPrice({ menu: [] }), null)
  assert.equal(budgetScore({ menu: [{ price: 12000 }] }, 10000) < 1, true)
})

test('distance: 1 − distance/radius, clamped', () => {
  assert.equal(distanceScore(0, 3), 1)
  close(distanceScore(1500, 3), 0.5)
  assert.equal(distanceScore(4000, 3), 0)
  assert.equal(distanceScore(null, 3), NEUTRAL)
})

test('chip: average of type match and share of matching moods; empty place tags are neutral', () => {
  const soto = { food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'] }
  assert.equal(chipScore(soto, { foodType: 'makanan_berat', mood: ['berkuah', 'gurih'] }), 1)
  close(chipScore(soto, { foodType: 'makanan_berat', mood: ['berkuah', 'pedas'] }), (1 + 0.5) / 2)
  assert.equal(chipScore(soto, { foodType: 'minuman', mood: [] }), 0)
  assert.equal(chipScore({ food_types: [], mood_tags: [] }, { foodType: 'minuman', mood: ['pedas'] }), NEUTRAL, 'tidak dihukum')
  assert.equal(chipScore(soto, { foodType: null, mood: [] }), NEUTRAL, 'tanpa chip')
  assert.equal(chipScore({ menu: [{ food_type: 'dessert', mood_tags: ['manis'] }] }, { foodType: 'dessert', mood: ['manis'] }), 1, 'tag menu lokal ikut')
})

test('disabling similarity drops w3 and renormalizes the rest to sum 1', () => {
  const weights = effectiveWeights(WEIGHTS, { similarity: false })
  assert.equal(weights.similarity, 0)
  close(Object.values(weights).reduce((a, b) => a + b, 0), 1)
  close(weights.distance, 0.2 / 0.55)
  assert.throws(() => effectiveWeights({ budget: 0, distance: 0, similarity: 0, rating: 0, chip: 0 }), /lebih dari 0/)
})

test('scorePlace sums weighted components into 0–100 with a breakdown per component', () => {
  const candidate = { distanceMeters: 0, price_min: 10000, food_types: ['makanan_berat'], mood_tags: ['berkuah'], similarity: 1 }
  const query = { budgetMax: 25000, radiusKm: 3, foodType: 'makanan_berat', mood: ['berkuah'] }
  const { score, breakdown } = scorePlace(candidate, query)
  assert.deepEqual(Object.keys(breakdown), COMPONENTS)
  assert.equal(score, 100)
  const weak = scorePlace({ ...candidate, distanceMeters: 3000, similarity: 0, price_min: null }, query)
  close(weak.score, (0.15 * 0.5 + 0.2 * 0 + 0.45 * 0 + 0.2 * 1) * 100)
  assert.equal(scorePlace({ ...candidate, similarity: null }, query).breakdown.similarity, NEUTRAL)
})

test('unknown price still scores (neutral budget) instead of being dropped', () => {
  const query = { budgetMax: 20000, radiusKm: 3, foodType: null, mood: [] }
  const unknown = scorePlace({ distanceMeters: 500, price_min: null, similarity: 0.5 }, query)
  const tooExpensive = scorePlace({ distanceMeters: 500, price_min: 40000, similarity: 0.5 }, query)
  assert.ok(unknown.score > tooExpensive.score)
})
