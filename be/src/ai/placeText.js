// Teks deskripsi tempat (A2) yang di-embed sebagai "passage". Fungsi murni.
// Hanya menyusun data yang ada (OSM + CSV enrichment + menu lokal); tidak ada yang ditebak.
import { FOOD_TYPE_LABELS } from '../config/tags.js'

export const CATEGORY_LABELS = Object.freeze({
  restaurant: 'Rumah makan',
  cafe: 'Kafe',
  fast_food: 'Restoran cepat saji',
  food_court: 'Pujasera',
})

// Terjemahan nilai cuisine OSM yang umum di DIY, agar cocok dengan kueri berbahasa Indonesia.
// Nilai lain dipakai apa adanya (garis bawah → spasi).
export const CUISINE_LABELS = Object.freeze({
  indonesian: 'masakan Indonesia',
  regional: 'masakan daerah',
  local: 'masakan lokal',
  javanese: 'masakan Jawa',
  traditional: 'masakan tradisional',
  coffee_shop: 'kedai kopi',
  kopi: 'kopi',
  tea: 'teh',
  bubble_tea: 'boba, minuman teh susu',
  juice: 'jus buah',
  drinks: 'minuman',
  drink: 'minuman',
  chicken: 'ayam',
  ayam: 'ayam',
  ayam_geprek: 'ayam geprek',
  fish: 'ikan',
  seafood: 'seafood, makanan laut',
  noodle: 'mie',
  noodles: 'mie',
  mie_ayam: 'mie ayam',
  ramen: 'ramen',
  soup: 'sup berkuah',
  soto: 'soto berkuah',
  bakso: 'bakso berkuah',
  meatball: 'bakso',
  meat_ball: 'bakso',
  satay: 'sate',
  gudeg: 'gudeg',
  nasi_padang: 'nasi Padang',
  barbecue: 'bakar-bakaran',
  grill: 'bakar-bakaran',
  friture: 'gorengan',
  ice_cream: 'es krim',
  cake: 'kue',
  pastry: 'kue dan pastry',
  donut: 'donat',
  pancake: 'pancake',
  martabak: 'martabak',
  breakfast: 'sarapan',
  brunch: 'sarapan siang',
  asian: 'masakan Asia',
  chinese: 'masakan Tionghoa',
  japanese: 'masakan Jepang',
  korean: 'masakan Korea',
  thai: 'masakan Thailand',
  indian: 'masakan India',
  arab: 'masakan Arab',
  middle_eastern: 'masakan Timur Tengah',
  international: 'masakan internasional',
  italian: 'masakan Italia',
  italian_pizza: 'pizza',
  pizza: 'pizza',
  pasta: 'pasta',
  burger: 'burger',
  sandwich: 'roti lapis',
  steak: 'steak',
  steak_house: 'steak',
  american: 'masakan Amerika',
  jamu: 'jamu',
})

const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim().replace(/\s+/g, ' ') : null)
const rupiah = (value) => `Rp ${Math.round(value).toLocaleString('id-ID')}`

export function cuisineText(cuisine) {
  const parts = (clean(cuisine) ?? '').split(/[;,]/).map((part) => part.trim().toLowerCase()).filter(Boolean)
  const labels = parts.map((part) => CUISINE_LABELS[part] ?? part.replace(/_/g, ' '))
  return [...new Set(labels)].join(', ')
}

export function priceText(min, max) {
  const hasMin = Number.isFinite(min)
  const hasMax = Number.isFinite(max)
  if (hasMin && hasMax) return min === max ? `Harga sekitar ${rupiah(min)}` : `Harga sekitar ${rupiah(min)} sampai ${rupiah(max)}`
  if (hasMin) return `Harga mulai ${rupiah(min)}`
  if (hasMax) return `Harga sampai ${rupiah(max)}`
  return null
}

/**
 * place: baris places (name, category, cuisine, address, food_types, mood_tags, price_min, price_max,
 *        menu_utama, suasana, cocok_untuk). menus: [{ name, price }] dari food_places (boleh kosong).
 * Contoh: "Warung Soto Pak Dhe. Rumah makan di Godean, Sleman. Makanan berat: soto ayam, nasi.
 *          Rasa: gurih, berkuah. Suasana: sederhana, tenang. Cocok untuk makan santai. Harga sekitar Rp 12.000 sampai Rp 20.000."
 */
export function buildPlaceText(place, menus = []) {
  const sentences = []
  const name = clean(place.name)
  if (name) sentences.push(name)

  const kind = CATEGORY_LABELS[place.category] ?? 'Tempat makan'
  const address = clean(place.address)
  sentences.push(address ? `${kind} di ${address}` : kind)

  const cuisine = cuisineText(place.cuisine)
  if (cuisine) sentences.push(`Masakan: ${cuisine}`)

  const menuNames = [...new Set([
    ...(clean(place.menu_utama)?.split(/[;,]/).map((item) => item.trim()).filter(Boolean) ?? []),
    ...menus.map((menu) => clean(menu.name)).filter(Boolean),
  ].map((item) => item.toLowerCase()))]
  const types = (place.food_types ?? []).map((type) => FOOD_TYPE_LABELS[type]).filter(Boolean)
  if (types.length && menuNames.length) {
    const label = types.join(', ')
    sentences.push(`${label[0].toUpperCase()}${label.slice(1)}: ${menuNames.join(', ')}`)
  } else if (menuNames.length) {
    sentences.push(`Menu: ${menuNames.join(', ')}`)
  } else if (types.length) {
    sentences.push(`Menyediakan ${types.join(', ')}`)
  }

  if (place.mood_tags?.length) sentences.push(`Rasa: ${place.mood_tags.join(', ')}`)
  const suasana = clean(place.suasana)
  if (suasana) sentences.push(`Suasana: ${suasana}`)
  const cocok = clean(place.cocok_untuk)
  if (cocok) sentences.push(`Cocok untuk ${cocok}`)

  const menuPrices = menus.map((menu) => menu.price).filter(Number.isFinite)
  const price = priceText(
    place.price_min ?? (menuPrices.length ? Math.min(...menuPrices) : null),
    place.price_max ?? (menuPrices.length ? Math.max(...menuPrices) : null),
  )
  if (price) sentences.push(price)

  return `${sentences.join('. ')}.`
}

// Tempat dianggap "diperkaya" bila punya data dari CSV enrichment atau menu lokal.
export function isEnriched(place, menus = []) {
  return Boolean(place.food_types?.length || place.mood_tags?.length || clean(place.menu_utama)
    || clean(place.suasana) || clean(place.cocok_untuk) || place.price_min !== null && place.price_min !== undefined
    || menus.length)
}

// Kata-kata tempat untuk aturan pengecualian ("jangan pedas"): nama, cuisine, menu, dan tag.
export function placeKeywords(place, menus = []) {
  return [
    place.name, place.cuisine, cuisineText(place.cuisine), place.menu_utama,
    ...(place.food_types ?? []), ...(place.mood_tags ?? []),
    ...menus.flatMap((menu) => [menu.name, ...(menu.mood_tags ?? [])]),
  ].filter(Boolean).join(' ').toLowerCase()
}

// true bila teks/tag tempat memuat salah satu kata dikecualikan (utuh, bukan potongan kata).
export function mentionsAny(place, terms, menus = []) {
  if (!terms.length) return false
  const text = placeKeywords(place, menus)
  return terms.some((term) => new RegExp(`(^|[^\\p{L}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(text))
}
