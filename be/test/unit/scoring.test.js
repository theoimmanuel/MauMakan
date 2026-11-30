import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  WEIGHTS, NEUTRAL, PRICE_LEVEL_RANGES, UNDER_BUDGET_SCORE, MENU_MISMATCH, KEYWORD_MATCH,
  scorePlace, rankPlaces, budgetScore, distanceScore, ratingScore, tasteScore, moodScore,
} from '../../src/ai/scoring.js'

const place = (overrides = {}) => ({
  id: 'p', name: 'Warung', category: 'Restoran', rating: 4.5, userRatingCount: 100,
  priceLevel: null, distanceMeters: 300, foods: [], ...overrides,
})
const menu = (name, mood_tag, price, price_min = null, price_max = null) => ({ id: name, name, category: 'x', mood_tag, price, price_min, price_max })

test('weights are constants that sum to 1', () => {
  assert.ok(Object.isFrozen(WEIGHTS))
  assert.equal(Math.round(Object.values(WEIGHTS).reduce((a, b) => a + b) * 1000), 1000)
})

test('score is 0..100 and the breakdown records value, weight, and basis for every component', () => {
  const { score, breakdown } = scorePlace(place(), { budget_max: 20000, food_type: 'pedas', mood: 'santai' })
  assert.ok(score >= 0 && score <= 100)
  assert.deepEqual(Object.keys(breakdown), ['budget', 'distance', 'taste', 'rating', 'mood', 'profile'])
  for (const [name, component] of Object.entries(breakdown)) {
    assert.equal(component.weight, WEIGHTS[name])
    assert.ok(component.value >= 0 && component.value <= 1)
    assert.ok('basis' in component)
  }
  const recomputed = Object.values(breakdown).reduce((sum, c) => sum + c.weight * c.value, 0) * 100
  assert.ok(Math.abs(recomputed - score) < 0.05)
})

// --- Budget -----------------------------------------------------------------------------------

test('budget: price inside the range scores 1, using local menu prices first', () => {
  const result = budgetScore(place({ foods: [menu('A', 'pedas', 15000), menu('B', 'manis', 22000)], priceLevel: 'PRICE_LEVEL_EXPENSIVE' }),
    { budget_min: 10000, budget_max: 20000 })
  assert.deepEqual(result, { value: 1, basis: 'menu', fit: 'within', priceMin: 15000, priceMax: 22000 })
})

test('budget out of range: above the maximum is penalized in proportion, far above scores 0', () => {
  const at = (price) => budgetScore(place({ foods: [menu('A', null, price)] }), { budget_max: 20000 })
  assert.equal(at(25000).value, 0.75) // 25% di atas budget
  assert.equal(at(30000).value, 0.5)
  assert.equal(at(40000).value, 0)
  assert.equal(at(90000).value, 0)
  assert.equal(at(30000).fit, 'over')
  assert.ok(at(30000).value < at(25000).value)
})

test('budget out of range: cheaper than the minimum is only slightly lower', () => {
  const result = budgetScore(place({ foods: [menu('Es Teh', null, 5000)] }), { budget_min: 20000, budget_max: 50000 })
  assert.deepEqual([result.value, result.fit], [UNDER_BUDGET_SCORE, 'under'])
})

test('budget falls back to catalog price ranges, then Google price level, then neutral', () => {
  const prefs = { budget_max: 20000 }
  assert.deepEqual(budgetScore(place({ foods: [menu('A', null, null, 10000, 18000)] }), prefs),
    { value: 1, basis: 'catalog', fit: 'within', priceMin: 10000, priceMax: 18000 })
  const level = budgetScore(place({ priceLevel: 'PRICE_LEVEL_MODERATE' }), prefs)
  assert.equal(level.basis, 'price_level')
  assert.deepEqual([level.priceMin, level.priceMax], PRICE_LEVEL_RANGES.PRICE_LEVEL_MODERATE)
  assert.equal(level.value, 0.5) // 30.000 vs budget 20.000
  assert.deepEqual(budgetScore(place(), prefs), { value: NEUTRAL, basis: null })
  assert.deepEqual(budgetScore(place({ foods: [menu('A', null, 999999)] }), {}), { value: NEUTRAL, basis: null }, 'tanpa budget')
})

// --- Jarak ------------------------------------------------------------------------------------

test('far places score low; within 500 m scores full', () => {
  const at = (distanceMeters) => distanceScore(place({ distanceMeters })).value
  assert.equal(at(0), 1)
  assert.equal(at(500), 1)
  assert.ok(at(1000) > 0.8 && at(1000) < 0.9)
  assert.ok(at(3000) > 0.4 && at(3000) < 0.45)
  assert.ok(at(14000) < 0.02, 'tempat jauh hampir 0')
  assert.ok(at(1000) > at(3000) && at(3000) > at(14000))
})

test('a far place loses to a near one with the same data', () => {
  const [first, second] = rankPlaces([place({ id: 'jauh', distanceMeters: 12000 }), place({ id: 'dekat', distanceMeters: 400 })])
  assert.deepEqual([first.id, second.id], ['dekat', 'jauh'])
  assert.ok(first.score - second.score >= 20)
})

test('unknown distance is neutral', () => {
  assert.deepEqual(distanceScore(place({ distanceMeters: null })), { value: NEUTRAL, basis: null })
})

// --- Rating -----------------------------------------------------------------------------------

test('no rating data is neutral, not zero', () => {
  for (const overrides of [{ rating: null, userRatingCount: null }, { rating: undefined, userRatingCount: undefined }]) {
    assert.deepEqual(ratingScore(place(overrides)), { value: NEUTRAL, basis: null })
  }
  const unrated = scorePlace(place({ rating: null, userRatingCount: null }))
  assert.equal(unrated.breakdown.rating.value, NEUTRAL)
  assert.ok(unrated.score > 0)
})

test('rating uses a Bayesian average so few reviews count less', () => {
  const fewPerfect = ratingScore(place({ rating: 5, userRatingCount: 2 })).value
  const manyGood = ratingScore(place({ rating: 4.6, userRatingCount: 800 })).value
  assert.ok(manyGood > fewPerfect)
  assert.equal(ratingScore(place({ rating: 4, userRatingCount: null })).basis, 'rating', 'rating tanpa jumlah ulasan tetap dipakai')
  assert.ok(ratingScore(place({ rating: 1, userRatingCount: 5000 })).value < 0.01)
})

// --- Selera dan mood ----------------------------------------------------------------------------

test('taste: menu evidence beats keywords; a menu without the tag is penalized; no preference is neutral', () => {
  assert.deepEqual(tasteScore(place({ foods: [menu('Ayam Geprek', 'pedas', 15000)] }), { food_type: 'pedas' }),
    { value: 1, basis: 'menu', food: 'Ayam Geprek', foodType: 'pedas' })
  assert.equal(tasteScore(place({ foods: [menu('Es Teh', 'manis', 5000)] }), { food_type: 'pedas' }).value, MENU_MISMATCH)
  assert.equal(tasteScore(place({ name: 'Ayam Geprek Bu Rum' }), { food_type: 'pedas' }).value, KEYWORD_MATCH)
  assert.equal(tasteScore(place({ category: 'Restoran Padang' }), { food_type: 'pedas' }).basis, 'keyword')
  assert.deepEqual(tasteScore(place(), { food_type: 'pedas' }), { value: NEUTRAL, basis: null, foodType: 'pedas' })
  assert.deepEqual(tasteScore(place({ name: 'Geprek' }), {}), { value: NEUTRAL, basis: null })
})

test('mood maps laper_banget → berat, santai → ringan, pengen_unik → hidden gem', () => {
  assert.equal(moodScore(place({ foods: [menu('Nasi Padang', 'berat', 20000)] }), { mood: 'laper_banget' }).value, 1)
  assert.equal(moodScore(place({ category: 'Kedai Kopi' }), { mood: 'santai' }).basis, 'keyword')
  assert.equal(moodScore(place({ rating: 4.7, userRatingCount: 85 }), { mood: 'pengen_unik' }).basis, 'hidden_gem')
  assert.equal(moodScore(place({ rating: 4.7, userRatingCount: 5000 }), { mood: 'pengen_unik' }).value, NEUTRAL, 'tempat populer bukan "unik"')
  assert.equal(moodScore(place(), {}).value, NEUTRAL)
})

// --- Urutan -----------------------------------------------------------------------------------

test('rankPlaces sorts by score, assigns ranks 1..n, and keeps Google order on ties', () => {
  const prefs = { budget_max: 20000, food_type: 'pedas' }
  const ranked = rankPlaces([
    place({ id: 'mahal', foods: [menu('Steak', 'berat', 90000)] }),
    place({ id: 'sama-1' }),
    place({ id: 'cocok', foods: [menu('Ayam Geprek', 'pedas', 15000)] }),
    place({ id: 'sama-2' }),
  ], prefs)
  assert.deepEqual(ranked.map((p) => p.id), ['cocok', 'sama-1', 'sama-2', 'mahal'])
  assert.deepEqual(ranked.map((p) => p.rank), [1, 2, 3, 4])
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].score >= ranked[i].score)
  assert.equal(ranked[0].scoreBreakdown.taste.food, 'Ayam Geprek')
})

test('without any preferences only distance and rating separate places', () => {
  const ranked = rankPlaces([place({ id: 'a', rating: 3.0 }), place({ id: 'b', rating: 4.8 })])
  assert.deepEqual(ranked.map((p) => p.id), ['b', 'a'])
  for (const name of ['budget', 'taste', 'mood']) assert.equal(ranked[0].scoreBreakdown[name].basis, null)
})
