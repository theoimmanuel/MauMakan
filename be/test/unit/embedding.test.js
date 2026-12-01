import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEmbedder, normalize, usesE5Prefix, withPrefix } from '../../src/ai/embedding.js'

test('e5 models get "query: " / "passage: " prefixes; other models do not', () => {
  assert.equal(usesE5Prefix('Xenova/multilingual-e5-small'), true)
  assert.equal(usesE5Prefix('intfloat/e5-base'), true)
  assert.equal(usesE5Prefix('Xenova/paraphrase-multilingual-MiniLM-L12-v2'), false)
  assert.equal(withPrefix('soto', 'query', 'Xenova/multilingual-e5-small'), 'query: soto')
  assert.equal(withPrefix('soto', 'passage', 'Xenova/multilingual-e5-small'), 'passage: soto')
  assert.equal(withPrefix('soto', 'query', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2'), 'soto')
  assert.throws(() => withPrefix('soto', 'doc', 'x/e5'), /type/)
})

test('vectors are L2-normalized and checked against the configured dimension', async () => {
  assert.deepEqual(normalize([3, 4]), [0.6, 0.8])
  const seen = []
  const embedder = createEmbedder({
    model: 'Xenova/multilingual-e5-small', dim: 2, loader: async () => async (texts) => { seen.push(...texts); return texts.map(() => [3, 4]) },
  })
  assert.equal(embedder.status, 'idle')
  assert.deepEqual(await embedder.embedText('anget', { type: 'query' }), [0.6, 0.8])
  assert.deepEqual(seen, ['query: anget'])
  assert.equal(embedder.status, 'ready')
  const wrong = createEmbedder({ model: 'x/y', dim: 3, loader: async () => async (texts) => texts.map(() => [1, 0]) })
  await assert.rejects(wrong.embedText('a', { type: 'query' }), /EMBEDDING_DIM=3/)
})

test('the model is loaded once (lazy), retried after a failure, and can be disabled', async () => {
  let loads = 0
  let fail = true
  const embedder = createEmbedder({
    model: 'x/y', dim: 1,
    loader: async () => { loads++; if (fail) throw new Error('download gagal'); return async (texts) => texts.map(() => [1]) },
  })
  await assert.rejects(embedder.load(), /download gagal/)
  assert.equal(embedder.status, 'error')
  fail = false
  await Promise.all([embedder.embedText('a', { type: 'query' }), embedder.embedText('b', { type: 'query' })])
  assert.equal(loads, 2, 'satu kali gagal, satu kali berhasil untuk dua permintaan bersamaan')
  assert.deepEqual(await embedder.embedTexts([], { type: 'passage' }), [])

  const disabled = createEmbedder({ model: 'x/y', dim: 1, enabled: false, loader: async () => assert.fail('tidak boleh dimuat') })
  assert.equal(disabled.status, 'disabled')
  assert.equal(disabled.enabled, false)
  await assert.rejects(disabled.embedText('a', { type: 'query' }), /AI_ENABLED/)
})
