// Satu-satunya tempat yang membaca process.env. Kode lain menerima nilai dari sini.
import { LOG_LEVELS } from '../utils/logger.js'

const DEFAULTS = {
  HOST: '127.0.0.1',
  PORT: '3000',
  FRONTEND_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'info',
  // Model embedding (A0). Keluarga e5 memakai awalan "query: " / "passage: " (lihat src/ai/embedding.js).
  EMBEDDING_MODEL: 'Xenova/multilingual-e5-small',
  EMBEDDING_DIM: '384',
  // Relatif terhadap folder be/ (cwd npm). Ikut disalin ke image bila di-deploy.
  MODEL_CACHE_DIR: '.model-cache',
  AI_ENABLED: 'true',
}

const BOOLEAN = { true: true, false: false, '1': true, '0': false }

function read(source, name) {
  const value = source[name]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : DEFAULTS[name]
}

export function loadConfig(source = process.env) {
  const errors = []

  const databaseUrl = read(source, 'DATABASE_URL')
  if (!databaseUrl) {
    errors.push('DATABASE_URL wajib diisi.')
  } else if (!URL.canParse(databaseUrl) || !['postgres:', 'postgresql:'].includes(new URL(databaseUrl).protocol)) {
    // Jangan tampilkan nilainya: connection string bisa berisi password.
    errors.push('DATABASE_URL harus berupa URL postgresql://...')
  }

  const portText = read(source, 'PORT')
  const port = Number(portText)
  if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
    errors.push(`PORT harus bilangan bulat 1–65535, bukan "${portText}".`)
  }

  const frontendOrigin = read(source, 'FRONTEND_ORIGIN')
  if (!URL.canParse(frontendOrigin)
    || !['http:', 'https:'].includes(new URL(frontendOrigin).protocol)
    || new URL(frontendOrigin).origin !== frontendOrigin) {
    errors.push(`FRONTEND_ORIGIN harus origin tanpa path/garis miring akhir, misalnya http://localhost:5173, bukan "${frontendOrigin}".`)
  }

  const logLevel = read(source, 'LOG_LEVEL')
  if (!(logLevel in LOG_LEVELS)) {
    errors.push(`LOG_LEVEL harus salah satu dari ${Object.keys(LOG_LEVELS).join(', ')}.`)
  }

  const embeddingDimText = read(source, 'EMBEDDING_DIM')
  const embeddingDim = Number(embeddingDimText)
  if (!/^\d+$/.test(embeddingDimText) || embeddingDim < 8 || embeddingDim > 4096) {
    errors.push(`EMBEDDING_DIM harus bilangan bulat 8–4096, bukan "${embeddingDimText}".`)
  }

  const embeddingModel = read(source, 'EMBEDDING_MODEL')
  if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(embeddingModel)) {
    errors.push(`EMBEDDING_MODEL harus nama model Hugging Face "pemilik/nama", bukan "${embeddingModel}".`)
  }

  const aiEnabledText = read(source, 'AI_ENABLED').toLowerCase()
  if (!(aiEnabledText in BOOLEAN)) {
    errors.push(`AI_ENABLED harus true atau false, bukan "${aiEnabledText}".`)
  }

  if (errors.length) {
    throw new Error(`Konfigurasi env tidak valid:\n- ${errors.join('\n- ')}`)
  }

  return Object.freeze({
    databaseUrl,
    host: read(source, 'HOST'),
    port,
    frontendOrigin,
    logLevel,
    embeddingModel,
    embeddingDim,
    modelCacheDir: read(source, 'MODEL_CACHE_DIR'),
    // false: rekomendasi tetap jalan tanpa kemiripan makna (bobot w3 = 0).
    aiEnabled: BOOLEAN[aiEnabledText],
  })
}
