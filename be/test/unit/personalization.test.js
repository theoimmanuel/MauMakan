import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  placeTags, foodTags, kindOf, decayedWeight, applyFeedback, profileScore, FEEDBACK_DELTA, MAX_WEIGHT, HALF_LIFE_DAYS,
} from '../../src/ai/personalization.js'
import { NEUTRAL, scorePlace } from '../../src/ai/scoring.js'

const now = new Date('2026-11-30T12:00:00Z')
const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
const menu = (mood_tag, category, price) => ({ id: category, name: category, mood_tag, category, price, price_min: null, price_max: null })

test('place tags come from local menus, else keywords, plus a price bucket', () => {
  assert.deepEqual(placeTags({ foods: [menu('pedas', 'ayam', 15000), menu('manis', 'minuman', 5000)] }),
    ['category:ayam', 'category:minuman', 'price:murah', 'taste:manis', 'taste:pedas'])
  assert.deepEqual(placeTags({ name: 'Kopi Klotok', category: 'Kafe', foods: [], priceLevel: 'PRICE_LEVEL_MODERATE' }),
    ['price:sedang', 'taste:ringan'])
  assert.deepEqual(placeTags({ name: 'Warung', category: 'Restoran', foods: [], priceLevel: 'PRICE_LEVEL_EXPENSIVE' }), ['price:mahal'])
  assert.deepEqual(placeTags({ name: 'Warung', foods: [] }), [])
  assert.deepEqual(foodTags({ category: 'mie', mood_tag: 'pedas', price_min: 12000, price_max: 25000 }), ['category:mie', 'price:murah', 'taste:pedas'])
  assert.equal(kindOf(['price:murah', 'taste:pedas', 'category:ayam']), 'category:ayam')
  assert.equal(kindOf(['price:murah', 'taste:pedas']), 'taste:pedas')
  assert.equal(kindOf(['price:murah']), null)
})

test('Like raises and Skip lowers tag weights, including the price range', () => {
  const tags = ['price:murah', 'taste:pedas']
  assert.deepEqual(applyFeedback(new Map(), tags, { action: 'like', now }),
    tags.map((tag) => ({ tag, weight: FEEDBACK_DELTA.like, updatedAt: now })))
  assert.deepEqual(applyFeedback(new Map(), tags, { action: 'skip', now }).map((e) => e.weight), [FEEDBACK_DELTA.skip, FEEDBACK_DELTA.skip])
})

test('changing Like → Skip undoes the Like; repeating the same action changes nothing', () => {
  const profile = new Map([['taste:pedas', { weight: 1, updatedAt: now }]])
  assert.deepEqual(applyFeedback(profile, ['taste:pedas'], { action: 'skip', previousAction: 'like', now }).map((e) => e.weight), [-0.5])
  assert.deepEqual(applyFeedback(profile, ['taste:pedas'], { action: 'like', previousAction: 'like', now }), [])
})

test('weights are clamped to ±MAX_WEIGHT', () => {
  let profile = new Map()
  for (let i = 0; i < 20; i++) {
    profile = new Map(applyFeedback(profile, ['taste:pedas'], { action: 'like', now }).map((e) => [e.tag, e]))
  }
  assert.equal(profile.get('taste:pedas').weight, MAX_WEIGHT)
})

test(`old weights decay: half after ${HALF_LIFE_DAYS} days, a quarter after ${HALF_LIFE_DAYS * 2}`, () => {
  assert.equal(decayedWeight({ weight: 4, updatedAt: now }, now), 4)
  assert.ok(Math.abs(decayedWeight({ weight: 4, updatedAt: daysAgo(HALF_LIFE_DAYS) }, now) - 2) < 1e-9)
  assert.ok(Math.abs(decayedWeight({ weight: -4, updatedAt: daysAgo(HALF_LIFE_DAYS * 2) }, now) + 1) < 1e-9)
  assert.equal(decayedWeight(undefined, now), 0)
  // Feedback baru ditambahkan ke bobot yang sudah meluruh.
  const old = new Map([['taste:pedas', { weight: 4, updatedAt: daysAgo(HALF_LIFE_DAYS) }]])
  assert.ok(Math.abs(applyFeedback(old, ['taste:pedas'], { action: 'like', now })[0].weight - 3) < 1e-9)
})

test('profile score is neutral without matching tags and moves toward 1 or 0 with liked or skipped tags', () => {
  assert.deepEqual(profileScore(['taste:pedas'], new Map(), now), { value: NEUTRAL, basis: null })
  assert.deepEqual(profileScore([], new Map([['taste:pedas', { weight: 3, updatedAt: now }]]), now), { value: NEUTRAL, basis: null })
  const profile = new Map([['taste:pedas', { weight: 3, updatedAt: now }], ['taste:ringan', { weight: -3, updatedAt: now }]])
  const liked = profileScore(['taste:pedas', 'price:murah'], profile, now)
  const skipped = profileScore(['taste:ringan'], profile, now)
  assert.deepEqual([liked.basis, liked.matched], ['profile', ['taste:pedas']])
  assert.ok(liked.value > 0.8 && liked.value < 1)
  assert.ok(skipped.value < 0.2 && skipped.value > 0)
  assert.ok(profileScore(['taste:pedas'], new Map([['taste:pedas', { weight: 3, updatedAt: daysAgo(90) }]]), now).value < liked.value, 'profil lama melemah')
})

test('the profile becomes part of the score', () => {
  const place = { name: 'Ayam Geprek', category: 'Restoran', foods: [], rating: null, distanceMeters: null }
  const profile = new Map([['taste:pedas', { weight: 4, updatedAt: now }]])
  const withProfile = scorePlace(place, {}, { profile, now })
  const without = scorePlace(place, {}, { now })
  assert.ok(withProfile.score > without.score)
  assert.equal(withProfile.breakdown.profile.basis, 'profile')
  assert.deepEqual(withProfile.tags, ['taste:pedas'])
})

test('price buckets line up with Google price levels', () => {
  const bucket = (priceLevel) => placeTags({ name: 'x', foods: [], priceLevel }).find((tag) => tag.startsWith('price:'))
  assert.deepEqual(['PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE', 'PRICE_LEVEL_VERY_EXPENSIVE'].map(bucket),
    ['price:murah', 'price:sedang', 'price:mahal', 'price:mahal'])
})
