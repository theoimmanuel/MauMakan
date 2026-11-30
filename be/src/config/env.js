// Satu-satunya tempat yang membaca process.env. Kode lain menerima nilai dari sini.
import { LOG_LEVELS } from '../utils/logger.js'

const DEFAULTS = {
  HOST: '127.0.0.1',
  PORT: '3000',
  FRONTEND_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'info',
}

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

  if (errors.length) {
    throw new Error(`Konfigurasi env tidak valid:\n- ${errors.join('\n- ')}`)
  }

  return Object.freeze({
    databaseUrl,
    host: read(source, 'HOST'),
    port,
    frontendOrigin,
    // Opsional: tanpa key, POST /recommendations menjawab 503.
    googlePlacesApiKey: read(source, 'GOOGLE_PLACES_API_KEY') ?? '',
    logLevel,
  })
}
