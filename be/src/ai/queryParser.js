// Memahami permintaan (A4): angka dan negasi diambil dengan regex (bukan model), sisanya untuk embedding.
// Fungsi murni.
import { FOOD_TYPE_LABELS, MOODS } from '../config/tags.js'

export const DEFAULT_RADIUS_KM = 3
// "dekat" / "deket sini" tanpa angka.
export const NEAR_RADIUS_KM = 1
export const RADIUS_LIMITS_KM = Object.freeze({ min: 0.2, max: 25 })
export const MAX_PARSED_BUDGET = 1_000_000

const BUDGET_PREFIX = String.raw`(?:(?:budget|bujet|dana|harga|maks(?:imal|imum)?|max|paling\s+mahal|di\s*bawah|kurang\s+dari|gak\s+lebih\s+dari|ga\s+lebih\s+dari|nggak\s+lebih\s+dari|tidak\s+lebih\s+dari|under|<)\s*:?\s*)*`
const NUMBER = String.raw`\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?`
// "25rb", "25 ribu", "25k", "Rp25.000", "Rp 25rb", "1,5 juta", "budget 25000"
const MONEY = new RegExp(
  String.raw`(?<![\p{L}\d])${BUDGET_PREFIX}(?:(?<rp>rp\.?)\s*(?<n1>${NUMBER})\s*(?<u1>rb|ribu|k|jt|juta)?|(?<n2>${NUMBER})\s*(?<u2>rb|ribu|rebu|k|jt|juta)|(?<kw>budget|bujet|harga|maks(?:imal)?|max|di\s*bawah)\s*:?\s*(?<n3>\d{1,3}(?:[.,]\d{3})+|\d{4,7})|(?<n4>\d{1,3}(?:\.\d{3})+)(?!\s*(?:km|m\b|meter|kilo)))(?![\p{L}\d])`,
  'giu',
)
// "2 km", "500 m", "1,5 kilo", "radius 3km", "2 km dari sini"
const DISTANCE = new RegExp(
  String.raw`(?<![\p{L}\d])(?:(?:dalam|radius|maks(?:imal)?|max|sekitar|paling\s+jauh|jarak)\s*:?\s*)*(?<n>\d+(?:[.,]\d+)?)\s*(?<u>km|kilo(?:meter)?|m|meter)(?:\s+(?:dari\s+(?:sini|aku|saya|lokasi(?:ku)?|kampus)|aja|saja))?(?![\p{L}\d])`,
  'giu',
)
// "dekat", "deket sini", "yang dekat-dekat aja", "terdekat" — tetapi bukan "dekat kampus" (itu lokasi).
const NEAR = /(?<![\p{L}\d])(?:yang\s+)?(?:ter)?(?:dekat|deket)(?:[\s-]+(?:dekat|deket))?(?:\s+(?:sini|dari\s+sini|aja|saja|banget|ya))*(?=$|[\s.,!?;]*$|[\s]*[,.;!?])/giu
// "jangan pedas", "tanpa santan", "gak pake micin", "nggak mau yang terlalu manis"
const NEGATION = /(?<![\p{L}\d])(?:jangan|tanpa|gak\s+pake|ga\s+pake|gak\s+pakai|ga\s+pakai|nggak\s+pake|nggak\s+pakai|ngga\s+pake|enggak\s+pake|tidak\s+pakai|gak\s+mau|ga\s+mau|nggak\s+mau|ngga\s+mau|enggak\s+mau|tidak\s+mau|ogah|anti)\s+(?:(?:yang|terlalu|kebanyakan|banyak|pake|pakai|ada|makanan|makan|rasa)\s+)*(?<term>[\p{L}-]+)(?:\s+(?:banget|bgt|sekali|amat))?/giu

// Ejaan gaul → kosakata tag.
const SLANG = Object.freeze({ pedes: 'pedas', pedess: 'pedas', manies: 'manis', kuah: 'berkuah', krispi: 'crispy', kriuk: 'crispy', seger: 'segar' })

const UNIT_MULTIPLIER = { rb: 1000, ribu: 1000, rebu: 1000, k: 1000, jt: 1_000_000, juta: 1_000_000 }

// "25.000" → 25000, "1,5" → 1.5, "25,000" → 25000
function toNumber(text) {
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(text)) return Number(text.replace(/[.,]/g, ''))
  return Number(text.replace(',', '.'))
}

function cleanUp(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,.;!?])(?:\s*[,.;!?])+/g, '$1')
    .replace(/^[\s,.;!?-]+|[\s,;!?-]+$/g, '')
    .replace(/\.$/, '')
    .trim()
}

/**
 * Teks bebas → { budgetMax, radiusKm, exclude, cleanText }.
 * cleanText = teks tanpa frasa budget, radius, dan negasi (yang di-embed).
 */
export function parseQueryText(text = '') {
  let rest = ` ${String(text ?? '')} `
  const budgets = []
  rest = rest.replace(MONEY, (...args) => {
    const groups = args.at(-1)
    const number = toNumber(groups.n1 ?? groups.n2 ?? groups.n3 ?? groups.n4)
    const unit = (groups.u1 ?? groups.u2 ?? '').toLowerCase()
    let value = number * (UNIT_MULTIPLIER[unit] ?? 1)
    // "Rp 25" atau "budget 25" tanpa satuan jelas berarti ribuan.
    if (!unit && value < 1000) value *= 1000
    if (Number.isFinite(value) && value > 0 && value <= MAX_PARSED_BUDGET) budgets.push(Math.round(value))
    return ' '
  })

  const radii = []
  rest = rest.replace(DISTANCE, (...args) => {
    const groups = args.at(-1)
    const number = toNumber(groups.n)
    const km = /^k/i.test(groups.u) ? number : number / 1000
    if (Number.isFinite(km) && km > 0) radii.push(Math.min(RADIUS_LIMITS_KM.max, Math.max(RADIUS_LIMITS_KM.min, km)))
    return ' '
  })
  rest = rest.replace(NEAR, () => {
    radii.push(NEAR_RADIUS_KM)
    return ' '
  })

  const exclude = []
  rest = rest.replace(NEGATION, (...args) => {
    const term = args.at(-1).term.toLowerCase()
    const normalized = SLANG[term] ?? term
    if (!exclude.includes(normalized)) exclude.push(normalized)
    return ' '
  })

  return {
    // Beberapa angka (mis. "10–20rb") → yang terbesar adalah batas atas.
    budgetMax: budgets.length ? Math.max(...budgets) : null,
    radiusKm: radii.length ? Math.min(...radii) : null,
    exclude,
    cleanText: cleanUp(rest),
  }
}

const joinList = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} dan ${items.at(-1)}`)

// Chip → frasa untuk embedding, mis. "makanan berat, rasa berkuah dan gurih".
export function chipPhrase({ foodType = null, mood = [] } = {}) {
  const parts = []
  if (foodType && FOOD_TYPE_LABELS[foodType]) parts.push(FOOD_TYPE_LABELS[foodType])
  const moods = (mood ?? []).filter((item) => MOODS.includes(item))
  if (moods.length) parts.push(`rasa ${joinList(moods)}`)
  return parts.join(', ')
}

/**
 * Sesi (baris sessions) → query terstruktur untuk rekomendasi.
 * Chip/slider menang bila bentrok dengan teks: budget_max dan radius_km sesi dipakai bila tidak null,
 * dan mood yang dipilih lewat chip tidak ikut dikecualikan walau teks berkata "jangan".
 */
export function buildQuery(session, { defaultRadiusKm = DEFAULT_RADIUS_KM } = {}) {
  const parsed = parseQueryText(session.query_text ?? '')
  const mood = session.mood ?? []
  const exclude = parsed.exclude.filter((term) => !mood.includes(term) && term !== session.food_type)
  const phrase = chipPhrase({ foodType: session.food_type, mood })
  const embedText = [parsed.cleanText, phrase].filter(Boolean).join(', ')
  const budgetMax = session.budget_max ?? parsed.budgetMax
  const radiusKm = session.radius_km ?? parsed.radiusKm ?? defaultRadiusKm
  return {
    budgetMax,
    radiusKm,
    exclude,
    foodType: session.food_type ?? null,
    mood,
    embedText,
    understood: { budget_max: budgetMax, radius_km: radiusKm, exclude_terms: exclude },
  }
}
