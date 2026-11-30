// Skor rekomendasi v1 berbasis aturan. Setiap komponen bernilai 0..1, lalu dijumlah berbobot → 0..100.
// Komponen tanpa data (atau tanpa preferensi pengguna) bernilai NEUTRAL dengan basis null,
// sehingga tidak menaikkan/menurunkan skor secara sepihak dan tidak dipakai sebagai alasan.
import { placeTags, profileScore } from './personalization.js'

// profile (M7) = kecocokan dengan profil selera yang dipelajari dari Like/Skip.
export const WEIGHTS = Object.freeze({ budget: 0.25, distance: 0.25, taste: 0.15, rating: 0.15, mood: 0.10, profile: 0.10 })
export const NEUTRAL = 0.5
export const TOP_N = 5

// Perkiraan harga per orang (Rupiah) untuk priceLevel Google, dipakai jika tidak ada menu lokal.
export const PRICE_LEVEL_RANGES = Object.freeze({
  PRICE_LEVEL_FREE: [0, 0],
  PRICE_LEVEL_INEXPENSIVE: [10_000, 30_000],
  PRICE_LEVEL_MODERATE: [30_000, 75_000],
  PRICE_LEVEL_EXPENSIVE: [75_000, 150_000],
  PRICE_LEVEL_VERY_EXPENSIVE: [150_000, 300_000],
})
// Lebih murah dari budget_min tetap baik, hanya sedikit kurang sesuai.
export const UNDER_BUDGET_SCORE = 0.8

// Jarak: nilai penuh sampai 500 m, lalu meluruh eksponensial (1 km ≈ 0,85; 3 km ≈ 0,43; 10 km ≈ 0,04).
export const NEAR_METERS = 500
export const DISTANCE_DECAY_METERS = 3000

// Rating: rata-rata Bayes agar 5,0 dari 2 ulasan tidak mengalahkan 4,6 dari 800 ulasan.
export const RATING_PRIOR = 3.5
export const RATING_PRIOR_REVIEWS = 20

// Kecocokan tag: bukti dari menu lokal lebih kuat daripada kata kunci nama/kategori Google.
export const MENU_MATCH = 1
export const KEYWORD_MATCH = 0.8
export const MENU_MISMATCH = 0.2
export const KEYWORDS = Object.freeze({
  pedas: ['pedas', 'sambal', 'geprek', 'penyet', 'padang', 'seblak', 'balado', 'rica'],
  manis: ['dessert', 'kue', 'roti', 'bakery', 'es krim', 'martabak', 'cokelat', 'coklat', 'donat'],
  berat: ['padang', 'prasmanan', 'nasi', 'sate', 'bebek', 'iga', 'steak', 'rumah makan', 'warung makan', 'gudeg'],
  ringan: ['kafe', 'cafe', 'kopi', 'coffee', 'angkringan', 'camilan', 'snack', 'salad', 'bakery'],
})

// Mood → tag makanan yang dicari. pengen_unik memakai aturan "permata tersembunyi".
export const MOOD_TAGS = Object.freeze({ laper_banget: 'berat', santai: 'ringan' })
export const HIDDEN_GEM = Object.freeze({ minRating: 4.3, minReviews: 10, maxReviews: 300 })

const neutral = () => ({ value: NEUTRAL, basis: null })
const round = (value, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits

export function priceRange(place) {
  const foods = place.foods ?? []
  const local = foods.map((food) => food.price).filter((price) => price !== null && price !== undefined)
  if (local.length) return { range: [Math.min(...local), Math.max(...local)], basis: 'menu' }
  const catalog = foods.filter((food) => food.price_min !== null && food.price_min !== undefined
    && food.price_max !== null && food.price_max !== undefined)
  if (catalog.length) {
    return { range: [Math.min(...catalog.map((f) => f.price_min)), Math.max(...catalog.map((f) => f.price_max))], basis: 'catalog' }
  }
  const level = PRICE_LEVEL_RANGES[place.priceLevel]
  return level ? { range: level, basis: 'price_level' } : null
}

export function budgetScore(place, { budget_min: budgetMin = null, budget_max: budgetMax = null }) {
  if (budgetMin === null && budgetMax === null) return neutral()
  const price = priceRange(place)
  if (!price) return neutral()
  const [low, high] = price.range
  const max = budgetMax ?? Infinity
  let value = 1
  let fit = 'within'
  if (low > max) {
    value = max > 0 ? Math.max(0, 1 - (low - max) / max) : 0 // 50% di atas budget → 0,5
    fit = 'over'
  } else if (high < (budgetMin ?? 0)) {
    value = UNDER_BUDGET_SCORE
    fit = 'under'
  }
  return { value, basis: price.basis, fit, priceMin: low, priceMax: high }
}

export function distanceScore(place) {
  const meters = place.distanceMeters
  if (meters === null || meters === undefined) return neutral()
  return { value: Math.exp(-Math.max(0, meters - NEAR_METERS) / DISTANCE_DECAY_METERS), basis: 'distance', meters }
}

export function ratingScore(place) {
  if (place.rating === null || place.rating === undefined) return neutral()
  const reviews = place.userRatingCount ?? 1
  const bayes = (RATING_PRIOR * RATING_PRIOR_REVIEWS + place.rating * reviews) / (RATING_PRIOR_REVIEWS + reviews)
  return { value: Math.min(1, Math.max(0, (bayes - 1) / 4)), basis: 'rating', rating: place.rating, reviews }
}

function tagScore(place, tag, mismatch) {
  const foods = place.foods ?? []
  if (foods.length) {
    const food = foods.find((item) => item.mood_tag === tag)
    return food ? { value: MENU_MATCH, basis: 'menu', food: food.name } : { value: mismatch, basis: 'menu' }
  }
  const text = `${place.name ?? ''} ${place.category ?? ''}`.toLowerCase()
  return KEYWORDS[tag].some((word) => text.includes(word)) ? { value: KEYWORD_MATCH, basis: 'keyword' } : neutral()
}

export function tasteScore(place, { food_type: foodType = null }) {
  if (!foodType) return neutral()
  return { ...tagScore(place, foodType, MENU_MISMATCH), foodType }
}

export function moodScore(place, { mood = null }) {
  if (!mood) return neutral()
  if (mood === 'pengen_unik') {
    const gem = place.rating >= HIDDEN_GEM.minRating
      && place.userRatingCount >= HIDDEN_GEM.minReviews && place.userRatingCount <= HIDDEN_GEM.maxReviews
    return gem ? { value: 1, basis: 'hidden_gem', mood } : { ...neutral(), mood }
  }
  // Mood lebih lunak dari selera: menu yang tidak cocok tidak dihukum sekeras tasteScore.
  return { ...tagScore(place, MOOD_TAGS[mood], 0.4), mood }
}

const COMPONENTS = {
  budget: budgetScore,
  distance: distanceScore,
  taste: tasteScore,
  rating: ratingScore,
  mood: moodScore,
  profile: (place, preferences, { tags, profile, now }) => profileScore(tags, profile, now),
}

// preferences: baris sesi { budget_min, budget_max, food_type, mood }.
// profile: Map tag → { weight, updatedAt } milik user (kosong/undefined = belum ada riwayat).
export function scorePlace(place, preferences = {}, { profile, now = new Date() } = {}) {
  const tags = placeTags(place)
  const breakdown = {}
  let total = 0
  for (const [name, score] of Object.entries(COMPONENTS)) {
    const component = score(place, preferences, { tags, profile, now })
    breakdown[name] = { ...component, value: round(component.value), weight: WEIGHTS[name] }
    total += WEIGHTS[name] * component.value
  }
  return { score: round(total * 100, 2), breakdown, tags }
}

// Mengurutkan dari skor tertinggi; skor sama mempertahankan urutan relevansi Google.
export function rankPlaces(places, preferences = {}, context = {}) {
  return places
    .map((place, index) => ({ place, index, ...scorePlace(place, preferences, context) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ place, score, breakdown, tags }, index) => ({ ...place, rank: index + 1, score, scoreBreakdown: breakdown, tags }))
}
