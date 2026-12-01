import { CARD_TONES, CATEGORY_ICONS, DEFAULT_CARD_ICON, TYPE_STYLES } from '@/constants/places'

/** Hanya tautan https yang ditampilkan (data tempat berasal dari luar). */
export function safeLink(value) {
  return typeof value === 'string' && /^https:\/\//i.test(value) ? value : null
}

function hash(text) {
  let value = 0
  for (const char of String(text)) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

/** Warna latar tetap untuk satu tempat (sama di kartu, riwayat, dan favorit). */
export function toneForKey(key) {
  return CARD_TONES[hash(key) % CARD_TONES.length]
}

/** Ikon tempat (pengganti foto): tipe makanan dulu, lalu kategori OSM. */
export function placeIcon(place) {
  return TYPE_STYLES[place?.food_types?.[0]]?.icon ?? CATEGORY_ICONS[place?.category] ?? DEFAULT_CARD_ICON
}

/** Warna latar tempat: per tipe makanan, atau tetap per id. */
export function placeTone(place) {
  return TYPE_STYLES[place?.food_types?.[0]]?.tone ?? toneForKey(place?.id)
}
