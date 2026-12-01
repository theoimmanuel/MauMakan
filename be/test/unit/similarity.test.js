import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cosine, minMaxNormalize } from '../../src/ai/similarity.js'

test('cosine of normalized vectors is their dot product, clamped to 0..1', () => {
  assert.equal(cosine([1, 0], [1, 0]), 1)
  assert.equal(cosine([1, 0], [0, 1]), 0)
  assert.equal(cosine([1, 0], [-1, 0]), 0, 'negatif dijepit ke 0')
  assert.ok(Math.abs(cosine([0.6, 0.8], [0.8, 0.6]) - 0.96) < 1e-12)
  assert.throws(() => cosine([1], [1, 0]), /Panjang/)
})

test('min-max stretches the narrow raw range to 0..1 and keeps unknowns null', () => {
  assert.deepEqual(minMaxNormalize([0.7, 0.8, 0.75, null]).map((v) => (v === null ? null : Number(v.toFixed(6)))), [0, 1, 0.5, null])
  assert.deepEqual(minMaxNormalize([0.7, 0.7]), [0.5, 0.5], 'semua sama: tidak membedakan')
  assert.deepEqual(minMaxNormalize([null, null]), [null, null])
  assert.deepEqual(minMaxNormalize([]), [])
})
