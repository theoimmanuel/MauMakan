// Kalimat alasan dari komponen skor tertinggi (lihat ai/scoring.js).
// Hanya komponen yang punya data (basis tidak null) dan bernilai cukup tinggi yang disebut.
export const REASON_THRESHOLD = 0.6
export const MAX_REASONS = 2
export const FALLBACK_REASON = 'Pilihan lain di sekitar lokasimu yang bisa dicoba.'

const number = new Intl.NumberFormat('id-ID')
const rupiah = (low, high) => (low === high ? `Rp ${number.format(low)}` : `Rp ${number.format(low)}–${number.format(high)}`)
const decimal = (value) => String(value).replace('.', ',')

export function formatDistance(meters) {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${decimal((meters / 1000).toFixed(1))} km`
}

const MOOD_PHRASES = {
  laper_banget: 'porsinya mengenyangkan buat yang lagi laper banget',
  santai: 'pas buat makan santai',
  pengen_unik: 'tempatnya jarang diketahui tapi ratingnya tinggi',
}

const PHRASES = {
  budget: ({ fit, priceMin, priceMax }) => ({
    within: `harganya masuk budget (${rupiah(priceMin, priceMax)})`,
    under: `harganya hemat (${rupiah(priceMin, priceMax)})`,
    over: `harganya hanya sedikit di atas budget (${rupiah(priceMin, priceMax)})`,
  })[fit],
  distance: ({ meters }) => `jaraknya dekat, ${formatDistance(meters)} dari lokasimu`,
  taste: ({ basis, food, foodType }) => (basis === 'menu' ? `ada menu ${foodType} seperti ${food}` : `cocok untuk selera ${foodType}`),
  rating: ({ rating, reviews }) => `ratingnya ${decimal(rating)} dari ${number.format(reviews)} ulasan`,
  mood: ({ mood }) => MOOD_PHRASES[mood],
  profile: () => 'mirip tempat yang pernah kamu sukai',
}

export function buildReason(breakdown) {
  const parts = Object.entries(breakdown)
    .filter(([name, component]) => PHRASES[name] && component.basis !== null && component.value >= REASON_THRESHOLD)
    .sort(([, a], [, b]) => b.weight * b.value - a.weight * a.value)
    .slice(0, MAX_REASONS)
    .map(([name, component]) => PHRASES[name](component))
  return parts.length ? `Direkomendasikan karena ${parts.join(' dan ')}.` : FALLBACK_REASON
}
