import { HttpError } from '../utils/httpError.js'
import { isValidCoordinate } from '../utils/geo.js'
import { FOOD_TYPES, MOODS } from '../config/tags.js'

// Kosakata chip ada di src/config/tags.js (sama dengan fe/src/constants/preferences.js).
export { FOOD_TYPES, MOODS }
export const MODES = ['search', 'surprise']
export const MAX_BUDGET = 1_000_000
export const RADIUS_KM = Object.freeze({ min: 1, max: 10 })
export const QUERY_TEXT_MAX = 200
export const LOCATION_TEXT_MAX = 200

const isMissing = (value) => value === undefined || value === null

// "Makanan berat" → "makanan_berat"
const normalize = (value) => (typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, '_') : '')

function normalizeChoice(value, allowed, field, label) {
  if (isMissing(value)) return null
  const normalized = normalize(value)
  if (!allowed.includes(normalized)) {
    throw new HttpError(400, `${label} (${field}) harus salah satu dari: ${allowed.join(', ')}.`)
  }
  return normalized
}

// Mood bisa lebih dari satu: daftar unik dengan urutan seperti dikirim. Satu string juga diterima.
// Daftar kosong berarti tidak ada preferensi mood.
function moods(value) {
  if (isMissing(value)) return null
  const list = Array.isArray(value) ? value : [value]
  if (list.length > MOODS.length) throw new HttpError(400, `Mood (mood) paling banyak ${MOODS.length} pilihan.`)
  const normalized = [...new Set(list.map((item) => normalizeChoice(item, MOODS, 'mood', 'Mood')))]
  return normalized.length ? normalized : null
}

// null = slider radius tidak disentuh (angka dari teks bebas boleh dipakai).
function radiusKm(value) {
  if (isMissing(value)) return null
  if (!Number.isInteger(value) || value < RADIUS_KM.min || value > RADIUS_KM.max) {
    throw new HttpError(400, `radius_km harus bilangan bulat ${RADIUS_KM.min}–${RADIUS_KM.max}.`)
  }
  return value
}

// null = slider budget tidak disentuh atau di "Rp 200.000+".
function budget(value, field) {
  if (isMissing(value)) return null
  if (!Number.isInteger(value) || value < 0 || value > MAX_BUDGET) {
    throw new HttpError(400, `${field} harus bilangan bulat Rupiah 0–${MAX_BUDGET}.`)
  }
  return value
}

// Teks bebas "Ceritain maunya apa": di-trim, maksimal 200 karakter, kosong = null.
function queryText(value) {
  if (isMissing(value)) return null
  if (typeof value !== 'string') throw new HttpError(400, 'query_text harus teks.')
  const text = value.trim().replace(/\s+/g, ' ')
  if (text.length > QUERY_TEXT_MAX) throw new HttpError(400, `query_text paling banyak ${QUERY_TEXT_MAX} karakter.`)
  return text || null
}

// Lokasi: koordinat browser (lat + lng) atau teks alamat (location_text, dikonversi lewat geocoder).
function location(body) {
  const hasLat = !isMissing(body.lat)
  const hasLng = !isMissing(body.lng)
  if (hasLat || hasLng) {
    const point = { lat: body.lat, lng: body.lng }
    if (!isValidCoordinate(point)) throw new HttpError(400, 'Koordinat tidak valid: lat -90..90 dan lng -180..180 berupa angka.')
    return point
  }
  if (isMissing(body.location_text)) return null
  if (typeof body.location_text !== 'string') throw new HttpError(400, 'location_text harus teks.')
  const text = body.location_text.trim()
  if (!text) return null
  if (text.length > LOCATION_TEXT_MAX) throw new HttpError(400, `Isi lokasi dengan 1–${LOCATION_TEXT_MAX} karakter.`)
  return { text }
}

/**
 * POST /sessions (kontrak docs/PENYESUAIAN-FE-BE.md bagian 4).
 * search  : wajib lokasi, dan wajib mood atau query_text.
 * surprise: semuanya opsional; preferensi diabaikan, hanya lokasi dan radius yang disimpan.
 */
export function validatePreferenceSession(body) {
  const mode = isMissing(body.mode) ? 'search' : body.mode
  if (!MODES.includes(mode)) throw new HttpError(400, `mode harus salah satu dari: ${MODES.join(', ')}.`)

  if (mode === 'surprise') {
    return {
      mode,
      budgetMax: null,
      foodType: null,
      mood: null,
      queryText: null,
      radiusKm: radiusKm(body.radius_km),
      location: location(body),
    }
  }

  const input = {
    mode,
    budgetMax: budget(body.budget_max, 'budget_max'),
    foodType: normalizeChoice(body.food_type, FOOD_TYPES, 'food_type', 'Tipe makanan'),
    mood: moods(body.mood),
    queryText: queryText(body.query_text),
    radiusKm: radiusKm(body.radius_km),
    location: location(body),
  }
  if (!input.location) {
    throw new HttpError(400, 'Lokasi wajib diisi: koordinat (lat, lng) atau location_text.')
  }
  if (!input.mood && !input.queryText) {
    throw new HttpError(400, 'Pilih minimal satu mood atau ceritakan maumu di query_text.')
  }
  return input
}
