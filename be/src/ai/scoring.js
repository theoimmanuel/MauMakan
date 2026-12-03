// Skor rekomendasi (A5): 0–100 = w1·budget + w2·jarak + w3·kemiripan + w4·rating + w5·chip.
// Setiap komponen bernilai 0..1. Fungsi murni; bobot di src/config/aiWeights.json.
import { readFileSync } from 'node:fs'

// Dibaca sekali saat modul dimuat (tanpa import JSON agar jalan tanpa peringatan di Node 22).
export const WEIGHTS = Object.freeze(JSON.parse(readFileSync(new URL('../config/aiWeights.json', import.meta.url), 'utf8')))
export const COMPONENTS = Object.freeze(['budget', 'distance', 'similarity', 'rating', 'chip'])
// Nilai untuk data yang tidak diketahui: tidak menaikkan dan tidak menghukum.
export const NEUTRAL = 0.5
// Tempat dengan harga di atas budget masih ikut sampai budget × 1,3 (skornya turun linear sampai 0).
export const BUDGET_TOLERANCE = 1.3

const round = (value, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits
const clamp01 = (value) => Math.min(1, Math.max(0, value))
const known = (value) => value !== null && value !== undefined && Number.isFinite(value)

// Harga terendah tempat: kolom enrichment dulu, lalu harga menu lokal (food_places).
export function lowestPrice(place) {
  if (known(place.price_min)) return place.price_min
  const prices = (place.menu ?? []).map((item) => item.price).filter(known)
  return prices.length ? Math.min(...prices) : null
}

// 1 bila harga ≤ budget, turun linear sampai 0 di budget × 1,3; 0,5 bila harga tidak diketahui.
export function budgetScore(place, budgetMax) {
  if (!known(budgetMax)) return NEUTRAL
  const price = lowestPrice(place)
  if (price === null) return NEUTRAL
  if (price <= budgetMax) return 1
  const limit = budgetMax * BUDGET_TOLERANCE
  return limit > budgetMax ? clamp01((limit - price) / (limit - budgetMax)) : 0
}

// 1 − jarak/radius.
export function distanceScore(distanceMeters, radiusKm) {
  if (!known(distanceMeters) || !known(radiusKm) || radiusKm <= 0) return NEUTRAL
  return clamp01(1 - distanceMeters / (radiusKm * 1000))
}

// Tag tempat = tag enrichment + tag menu lokal (foods.food_type / mood_tags).
export function placeTags(place) {
  const types = new Set(place.food_types ?? [])
  const moods = new Set(place.mood_tags ?? [])
  for (const item of place.menu ?? []) {
    if (item.food_type) types.add(item.food_type)
    for (const mood of item.mood_tags ?? []) moods.add(mood)
  }
  return { types: [...types], moods: [...moods] }
}

// Rata-rata kecocokan tipe makanan dan bagian mood yang cocok. Tag tempat kosong = netral, tidak dihukum.
export function chipScore(place, { foodType = null, mood = [] } = {}) {
  const { types, moods } = placeTags(place)
  const parts = []
  if (foodType) parts.push(types.length ? (types.includes(foodType) ? 1 : 0) : NEUTRAL)
  if (mood?.length) parts.push(moods.length ? mood.filter((item) => moods.includes(item)).length / mood.length : NEUTRAL)
  return parts.length ? parts.reduce((sum, value) => sum + value, 0) / parts.length : NEUTRAL
}

// Bobot yang berlaku: komponen yang dimatikan (mis. kemiripan saat embedding gagal) dibuang,
// lalu sisanya dinormalisasi ulang agar jumlahnya tetap 1.
export function effectiveWeights(base = WEIGHTS, { similarity = true } = {}) {
  const active = Object.fromEntries(COMPONENTS.map((name) => [name, name === 'similarity' && !similarity ? 0 : base[name] ?? 0]))
  const total = Object.values(active).reduce((sum, value) => sum + value, 0)
  if (total <= 0) throw new Error('Jumlah bobot skor harus lebih dari 0.')
  return Object.fromEntries(Object.entries(active).map(([name, value]) => [name, value / total]))
}

/**
 * candidate: { distanceMeters, price_min, food_types, mood_tags, menu, similarity (0..1 ternormalisasi atau null) }
 * query: { budgetMax, radiusKm, foodType, mood }
 * → { score: 0..100, breakdown: { budget, distance, similarity, rating, chip } (nilai 0..1) }
 */
export function scorePlace(candidate, query, weights = effectiveWeights()) {
  const breakdown = {
    budget: budgetScore(candidate, query.budgetMax),
    distance: distanceScore(candidate.distanceMeters, query.radiusKm),
    similarity: known(candidate.similarity) ? candidate.similarity : NEUTRAL,
    // Rating belum punya sumber data (keputusan terbuka #5): netral, bobot 0.
    rating: NEUTRAL,
    chip: chipScore(candidate, query),
  }
  const total = COMPONENTS.reduce((sum, name) => sum + (weights[name] ?? 0) * breakdown[name], 0)
  return {
    score: round(clamp01(total) * 100, 2),
    breakdown: Object.fromEntries(COMPONENTS.map((name) => [name, round(breakdown[name])])),
  }
}
