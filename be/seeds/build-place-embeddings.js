// npm run embed:places                                   → hitung vektor tempat yang belum punya (atau dari model lain)
// npm run embed:places -- --force                        → hitung ulang semua tempat
// npm run embed:places -- --model=Xenova/multilingual-e5-base --dim=768
//                                                        → model lain (EMBEDDING_MODEL/EMBEDDING_DIM di .env juga harus diganti)
// npm run embed:places -- --batch=16                     → ukuran batch (bawaan 32)
//
// Teks tiap tempat disusun src/ai/placeText.js (OSM + enrichment + menu lokal), disimpan ke
// places.description_text, lalu di-embed dengan awalan "passage: " ke places.embedding.
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { loadConfig } from '../src/config/env.js'
import { createPool } from '../src/db/pool.js'
import { createEmbedder } from '../src/ai/embedding.js'
import { buildPlaceText, isEnriched } from '../src/ai/placeText.js'
import { embeddingSummary, findPlacesForEmbedding, saveEmbeddings } from '../src/repositories/place.repository.js'
import { findMenusByPlaceIds } from '../src/repositories/food.repository.js'

export async function main(argv = process.argv.slice(2), log = console.log, { embedder: injected, pool: injectedPool } = {}) {
  const { values: options } = parseArgs({
    args: argv,
    options: {
      force: { type: 'boolean', default: false },
      model: { type: 'string' },
      dim: { type: 'string' },
      batch: { type: 'string', default: '32' },
    },
  })
  const batchSize = Number(options.batch)
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 256) throw new Error('--batch harus 1–256.')

  const config = injectedPool ? null : loadConfig()
  const model = options.model ?? injected?.model ?? config.embeddingModel
  const dim = options.dim ? Number(options.dim) : injected?.dim ?? config.embeddingDim
  const embedder = injected ?? createEmbedder({ model, dim, cacheDir: config.modelCacheDir, enabled: true })
  const pool = injectedPool ?? createPool(config.databaseUrl)

  try {
    const places = await findPlacesForEmbedding(pool, { model, force: options.force })
    log(`Model ${model} (dimensi ${dim}). ${places.length} tempat perlu di-embed${options.force ? ' (--force)' : ''}.`)
    if (!places.length) {
      log(JSON.stringify(await embeddingSummary(pool)))
      return { embedded: 0 }
    }
    const menus = await findMenusByPlaceIds(pool, places.map((place) => place.id))
    const started = performance.now()
    let enriched = 0
    for (let start = 0; start < places.length; start += batchSize) {
      const batch = places.slice(start, start + batchSize)
      const texts = batch.map((place) => buildPlaceText(place, menus.get(place.id)))
      enriched += batch.filter((place) => isEnriched(place, menus.get(place.id))).length
      const vectors = await embedder.embedTexts(texts, { type: 'passage' })
      await saveEmbeddings(pool, model, batch.map((place, index) => ({ id: place.id, text: texts[index], embedding: vectors[index] })))
      const done = start + batch.length
      const seconds = (performance.now() - started) / 1000
      log(`  [${done}/${places.length}] ${(done / seconds).toFixed(1)} tempat/detik`)
    }
    const seconds = (performance.now() - started) / 1000
    log(`Selesai dalam ${seconds.toFixed(1)} detik. Teks diperkaya: ${enriched}, teks dasar OSM: ${places.length - enriched}.`)
    const summary = await embeddingSummary(pool)
    log(`Ringkasan: ${summary.embedded}/${summary.places} tempat punya embedding, ${summary.models} model, dimensi ${summary.min_dim}–${summary.max_dim}.`)
    return { embedded: places.length, enriched }
  } finally {
    if (!injectedPool) await pool.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
