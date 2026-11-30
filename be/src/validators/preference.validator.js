import { HttpError } from '../utils/httpError.js'
import { isValidCoordinate } from '../utils/geo.js'

// Kosakata mengikuti pilihan di frontend. foods.mood_tag di seed memakai FOOD_TYPES yang sama.
export const FOOD_TYPES = ['pedas', 'manis', 'berat', 'ringan']
export const MOODS = ['laper_banget', 'pengen_unik', 'santai']
export const MODES = ['preference', 'surprise']
export const MAX_BUDGET = 1_000_000

const isMissing = (value) => value === undefined || value === null

// "Laper Banget" → "laper_banget"
function normalizeChoice(value, allowed, field, label) {
  if (isMissing(value)) return null
  const normalized = typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, '_') : ''
  if (!allowed.includes(normalized)) {
    throw new HttpError(400, `${label} (${field}) harus salah satu dari: ${allowed.join(', ')}.`)
  }
  return normalized
}

function budget(value, field) {
  if (isMissing(value)) return null
  if (!Number.isInteger(value) || value < 0 || value > MAX_BUDGET) {
    throw new HttpError(400, `${field} harus bilangan bulat Rupiah 0–${MAX_BUDGET}.`)
  }
  return value
}

// Lokasi: koordinat browser { lat, lng } atau teks 1–200 karakter (dikonversi lewat Google Places).
function location(value, required) {
  if (isMissing(value)) {
    if (required) throw new HttpError(400, 'Lokasi wajib diisi: koordinat { lat, lng } atau teks alamat.')
    return null
  }
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text || text.length > 200) throw new HttpError(400, 'Isi lokasi dengan 1–200 karakter.')
    return { text }
  }
  if (isValidCoordinate(value)) return { lat: value.lat, lng: value.lng }
  throw new HttpError(400, 'Koordinat tidak valid: lat -90..90 dan lng -180..180 berupa angka.')
}

export function validatePreferenceSession(body) {
  const mode = isMissing(body.mode) ? 'preference' : body.mode
  if (!MODES.includes(mode)) throw new HttpError(400, `mode harus salah satu dari: ${MODES.join(', ')}.`)

  if (mode === 'surprise') {
    // Surprise Me: tanpa preferensi, lokasi opsional.
    const extra = ['budget_min', 'budget_max', 'food_type', 'mood'].filter((field) => !isMissing(body[field]))
    if (extra.length) throw new HttpError(400, `Mode surprise tidak memakai preferensi (${extra.join(', ')}).`)
    return { mode, budgetMin: null, budgetMax: null, foodType: null, mood: null, location: location(body.location, false) }
  }

  const budgetMin = budget(body.budget_min, 'budget_min')
  const budgetMax = budget(body.budget_max, 'budget_max')
  if (budgetMin !== null && budgetMax !== null && budgetMin > budgetMax) {
    throw new HttpError(400, 'budget_min tidak boleh lebih besar dari budget_max.')
  }
  return {
    mode,
    budgetMin,
    budgetMax,
    foodType: normalizeChoice(body.food_type, FOOD_TYPES, 'food_type', 'Tipe makanan'),
    mood: normalizeChoice(body.mood, MOODS, 'mood', 'Mood'),
    location: location(body.location, true),
  }
}
