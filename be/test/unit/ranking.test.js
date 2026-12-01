import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kindOf, MAX_ITEMS, MAX_SAME_KIND_RUN, pickSurprise, rankCandidates, TOP_N } from '../../src/ai/ranking.js'

const place = (id, score, kind, extra = {}) => ({ id, score, food_types: kind ? [kind] : [], distanceMeters: 100, ...extra })

test('kind = first food type (enrichment or menu), else first OSM cuisine, else null', () => {
  assert.equal(kindOf({ food_types: ['minuman'] }), 'minuman')
  assert.equal(kindOf({ food_types: [], menu: [{ food_type: 'dessert' }] }), 'dessert')
  assert.equal(kindOf({ food_types: [], cuisine: 'Coffee_shop;tea' }), 'coffee_shop')
  assert.equal(kindOf({ food_types: [] }), null)
})

test('top 5 by score, at most 20 items, roles top/alt and ranks 1..n', () => {
  const ranked = rankCandidates(Array.from({ length: 30 }, (_, i) => place(`p${i}`, 100 - i, null)))
  assert.equal(ranked.length, MAX_ITEMS)
  assert.deepEqual(ranked.slice(0, TOP_N).map((item) => item.id), ['p0', 'p1', 'p2', 'p3', 'p4'])
  assert.deepEqual(ranked.map((item) => item.rank), Array.from({ length: MAX_ITEMS }, (_, i) => i + 1))
  assert.deepEqual([...new Set(ranked.map((item) => item.role))], ['top', 'alt'])
  assert.equal(ranked.filter((item) => item.role === 'top').length, TOP_N)
})

test('ties are broken by distance then id (stable, deterministic)', () => {
  const ranked = rankCandidates([place('b', 50, null, { distanceMeters: 900 }), place('a', 50, null, { distanceMeters: 900 }), place('c', 50, null, { distanceMeters: 100 })])
  assert.deepEqual(ranked.map((item) => item.id), ['c', 'a', 'b'])
})

test('alternatives never have more than 2 of the same kind in a row when another kind is nearby', () => {
  const candidates = [
    ...Array.from({ length: 5 }, (_, i) => place(`t${i}`, 100 - i, 'minuman')),
    ...Array.from({ length: 8 }, (_, i) => place(`m${i}`, 90 - i, 'minuman')),
    ...Array.from({ length: 4 }, (_, i) => place(`d${i}`, 80 - i, 'dessert')),
  ]
  const ranked = rankCandidates(candidates)
  assert.equal(ranked.length, candidates.length, 'tidak ada kandidat yang dibuang')
  const alternatives = ranked.slice(TOP_N)
  for (let i = MAX_SAME_KIND_RUN; i < 8; i++) {
    const run = alternatives.slice(i - MAX_SAME_KIND_RUN, i + 1).map(kindOf)
    assert.ok(new Set(run).size > 1, `peringkat ${TOP_N + i + 1}: ${run}`)
  }
})

test('Surprise Me with a location prefers nearby places (weight 1/(1 + km))', () => {
  const near = { id: 'near', distanceMeters: 0 }
  const far = { id: 'far', distanceMeters: 9000 }
  // bobot: near 1, far 0,1 → total 1,1; random < 1/1,1 memilih near.
  assert.equal(pickSurprise([near, far], () => 0.9).id, 'near')
  assert.equal(pickSurprise([near, far], () => 0.95).id, 'far')
  let nearCount = 0
  let seed = 1
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 1000; i++) if (pickSurprise([near, far], random).id === 'near') nearCount++
  assert.ok(nearCount > 850, `near dipilih ${nearCount}/1000`)
})

test('Surprise Me without a location is uniform; empty list gives null', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  assert.equal(pickSurprise(items, () => 0).id, 'a')
  assert.equal(pickSurprise(items, () => 0.5).id, 'b')
  assert.equal(pickSurprise(items, () => 0.99).id, 'c')
  assert.equal(pickSurprise([], () => 0.5), null)
})
