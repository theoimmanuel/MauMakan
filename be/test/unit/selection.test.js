import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickVaried, pickWeighted, pickWeightedFromTop, VARIETY_WINDOW } from '../../src/ai/selection.js'

const item = (id, tags) => ({ id, tags })

test('the next alternative avoids the same kind as the rejected place when possible', () => {
  const candidates = [item('a', ['category:ayam']), item('b', ['category:ayam']), item('c', ['category:mie'])]
  assert.equal(pickVaried(candidates, ['category:ayam', 'taste:pedas']).id, 'c')
  assert.equal(pickVaried(candidates, ['category:mie']).id, 'a')
  assert.equal(pickVaried(candidates, []).id, 'a', 'tanpa jenis → urutan rank')
  assert.equal(pickVaried([item('a', ['category:ayam']), item('b', ['category:ayam'])], ['category:ayam']).id, 'a', 'semua sejenis → rank teratas')
  assert.equal(pickVaried([], ['category:ayam']), null)
  const far = [...Array.from({ length: VARIETY_WINDOW }, (_, i) => item(`s${i}`, ['category:ayam'])), item('beda', ['category:mie'])]
  assert.equal(pickVaried(far, ['category:ayam']).id, 's0', 'tidak melompat lebih jauh dari jendela variasi')
})

test('weighted pick follows the weights', () => {
  const items = ['a', 'b', 'c']
  const weights = { a: 1, b: 3, c: 0 }
  const counts = { a: 0, b: 0, c: 0 }
  for (let i = 0; i < 1000; i++) counts[pickWeighted(items, (x) => weights[x], () => i / 1000)]++
  assert.ok(Math.abs(counts.a - 250) <= 3 && Math.abs(counts.b - 750) <= 3, JSON.stringify(counts))
  assert.ok(counts.c <= 3, 'bobot 0 hampir tidak pernah terpilih')
  assert.equal(pickWeighted([], () => 1), null)
  assert.equal(pickWeighted(['x'], () => 0, () => 0.99), 'x')
})

test('top-N pick ignores items below the top N and shuffles ties', () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ id: i, weight: i < 3 ? 1 : 0.5 }))
  const picked = new Set()
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 500; i++) picked.add(pickWeightedFromTop(items, (x) => x.weight, { n: 5, random }).id)
  for (const id of [0, 1, 2]) assert.ok(picked.has(id))
  assert.ok(picked.size > 5, 'seri di batas Top-N diacak, jadi lebih dari 5 item bisa muncul lintas panggilan')
  assert.equal(pickWeightedFromTop([], (x) => x), null)
})
