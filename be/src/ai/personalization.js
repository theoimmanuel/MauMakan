// Profil selera per user: bobot per tag, naik saat Like dan turun saat Skip, meluruh seiring waktu.
// Tag dibuat MauMakan sendiri dari menu lokal, kata kunci, dan kisaran harga — bukan konten Google.
//   taste:<pedas|manis|berat|ringan>   category:<nasi|mie|ayam|...>   price:<murah|sedang|mahal>

import { KEYWORDS, NEUTRAL, priceRange } from './scoring.js'

export const FEEDBACK_DELTA = Object.freeze({ like: 1, skip: -0.5 })
export const MAX_WEIGHT = 5
// Bobot berumur 30 hari tinggal setengahnya.
export const HALF_LIFE_DAYS = 30
// Batas dari titik tengah kisaran harga; selaras dengan priceLevel Google
// (INEXPENSIVE → murah, MODERATE → sedang, EXPENSIVE ke atas → mahal).
export const PRICE_BUCKETS = Object.freeze([['murah', 25_000], ['sedang', 60_000], ['mahal', Infinity]])

const DAY_MS = 24 * 60 * 60 * 1000

function priceTag(low, high) {
  const middle = (low + high) / 2
  return `price:${PRICE_BUCKETS.find(([, limit]) => middle < limit)[0]}`
}

// Tag sebuah tempat kandidat (bentuk tempat dari recommendation.service: name, category, foods, priceLevel).
export function placeTags(place) {
  const tags = new Set()
  const foods = place.foods ?? []
  for (const food of foods) {
    if (food.mood_tag) tags.add(`taste:${food.mood_tag}`)
    if (food.category) tags.add(`category:${food.category}`)
  }
  if (!foods.length) {
    const text = `${place.name ?? ''} ${place.category ?? ''}`.toLowerCase()
    for (const [taste, words] of Object.entries(KEYWORDS)) {
      if (words.some((word) => text.includes(word))) tags.add(`taste:${taste}`)
    }
  }
  const price = priceRange(place)
  if (price) tags.add(priceTag(...price.range))
  return [...tags].sort()
}

// Tag sebuah makanan dari katalog foods (untuk Surprise Me tanpa lokasi).
export function foodTags(food) {
  const tags = []
  if (food.category) tags.push(`category:${food.category}`)
  if (food.mood_tag) tags.push(`taste:${food.mood_tag}`)
  if (food.price_min !== null && food.price_min !== undefined && food.price_max !== null && food.price_max !== undefined) {
    tags.push(priceTag(food.price_min, food.price_max))
  }
  return tags.sort()
}

// "Jenis" tempat untuk variasi alternatif: kategori menu dulu, lalu selera.
export function kindOf(tags) {
  return tags.find((tag) => tag.startsWith('category:')) ?? tags.find((tag) => tag.startsWith('taste:')) ?? null
}

// profile: Map tag → { weight, updatedAt: Date }.
export function decayedWeight(entry, now = new Date()) {
  if (!entry) return 0
  const days = Math.max(0, (now - entry.updatedAt) / DAY_MS)
  return entry.weight * 0.5 ** (days / HALF_LIFE_DAYS)
}

/**
 * Perubahan profil untuk satu Like/Skip. Jika user mengganti pilihan (mis. Like → Skip),
 * efek pilihan lama dibatalkan dulu; pilihan yang sama diulang tidak mengubah apa pun.
 * Mengembalikan [{ tag, weight, updatedAt }] untuk disimpan.
 */
export function applyFeedback(profile, tags, { action, previousAction = null, now = new Date() }) {
  const delta = FEEDBACK_DELTA[action] - (previousAction ? FEEDBACK_DELTA[previousAction] : 0)
  if (!delta) return []
  return tags.map((tag) => {
    const weight = Math.max(-MAX_WEIGHT, Math.min(MAX_WEIGHT, decayedWeight(profile.get(tag), now) + delta))
    return { tag, weight, updatedAt: now }
  })
}

// Komponen skor 0..1: rata-rata bobot tag yang cocok, dipetakan halus (tanh) di sekitar netral 0,5.
export function profileScore(tags, profile, now = new Date()) {
  const matched = tags.filter((tag) => profile?.has(tag))
  if (!matched.length) return { value: NEUTRAL, basis: null }
  const average = matched.reduce((sum, tag) => sum + decayedWeight(profile.get(tag), now), 0) / matched.length
  return { value: NEUTRAL + 0.5 * Math.tanh(average / 2), basis: 'profile', matched }
}
