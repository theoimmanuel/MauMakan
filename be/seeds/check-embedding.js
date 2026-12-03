// npm run embed:check → muat model embedding, cetak dimensi vektor dan kemiripan beberapa pasang kalimat.
// Tidak butuh database. Pertama kali dijalankan, model diunduh ke MODEL_CACHE_DIR.
import { loadConfig } from '../src/config/env.js'
import { createEmbedder } from '../src/ai/embedding.js'
import { cosine } from '../src/ai/similarity.js'

const QUERY = 'yang anget-anget pas hujan'
const PASSAGES = ['soto ayam kuah hangat', 'wedang jahe panas', 'burger goreng renyah', 'es krim cokelat dingin']

try {
  // Tanpa DATABASE_URL pun skrip ini boleh jalan.
  const config = loadConfig({ DATABASE_URL: 'postgresql://localhost/unused', ...process.env })
  const embedder = createEmbedder({
    model: config.embeddingModel, dim: config.embeddingDim, cacheDir: config.modelCacheDir, enabled: true,
  })
  const started = performance.now()
  await embedder.load()
  console.log(`Model ${config.embeddingModel} dimuat dalam ${Math.round(performance.now() - started)} ms.`)

  const query = await embedder.embedText(QUERY, { type: 'query' })
  const passages = await embedder.embedTexts(PASSAGES, { type: 'passage' })
  console.log(`Dimensi vektor: ${query.length} (EMBEDDING_DIM=${config.embeddingDim})`)
  console.log(`\nKueri: "${QUERY}"`)
  const scores = PASSAGES.map((text, index) => ({ text, score: cosine(query, passages[index]) }))
    .sort((a, b) => b.score - a.score)
  for (const { text, score } of scores) console.log(`  ${score.toFixed(4)}  ${text}`)

  const soto = scores.find((item) => item.text.startsWith('soto')).score
  const burger = scores.find((item) => item.text.startsWith('burger')).score
  console.log(`\n${soto > burger ? 'OK' : 'GAGAL'}: soto ${soto > burger ? '>' : '<='} burger`)
  if (soto <= burger) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
