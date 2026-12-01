import { CATEGORY_LABELS, TYPE_STYLES } from '@/constants/places'
import { FOOD_TYPES, MOODS } from '@/constants/preferences'
import { formatDistance, formatPriceRange, formatRupiah } from '@/utils/format'
import { safeLink, toneForKey } from '@/utils/place'

const labelOf = (options, value) => options.find((option) => option.value === value)?.label ?? value
const hasValue = (value) => value !== null && value !== undefined
export const NO_PRICE = 'Harga belum tercatat'

/** Rentang harga tempat; bila kosong, dari harga menu lokal. null bila tidak ada data sama sekali. */
export function priceRangeOf(place, menu = []) {
  const { price_min: min, price_max: max } = place
  if (hasValue(min) || hasValue(max)) return [min ?? max, max ?? min]
  const prices = menu.map((item) => item.price).filter(hasValue)
  return prices.length ? [Math.min(...prices), Math.max(...prices)] : null
}

/**
 * Item dari POST /recommendations, /more, atau /surprise → data kartu.
 * Hanya data yang bisa disimpan sebagai JSON (kartu disimpan di sessionStorage); ikon dipilih saat render.
 * Persen cocok = `match_percent` dari backend (frontend tidak menghitung skor). Tidak ada alasan.
 */
export function itemToCard(item) {
  const place = item.place ?? {}
  const menu = item.menu ?? []
  const price = priceRangeOf(place, menu)
  const distance = hasValue(item.distance_m) ? formatDistance(item.distance_m) : null
  const foodType = place.food_types?.[0] ?? null

  return {
    key: item.item_id,
    itemId: item.item_id,
    placeId: place.id,
    role: item.role,
    title: place.name ?? 'Tempat tanpa nama',
    subtitle: CATEGORY_LABELS[place.category] ?? null,
    placeName: place.name ?? 'Tempat tanpa nama',
    address: place.address ?? null,
    score: hasValue(item.match_percent) ? item.match_percent : null,
    price: price ? formatPriceRange(price) : NO_PRICE,
    distance,
    moodTags: (place.mood_tags ?? []).map((mood) => labelOf(MOODS, mood)),
    typeTags: (place.food_types ?? []).map((type) => labelOf(FOOD_TYPES, type)),
    section: menu.length
      ? {
          label: 'Menu di sini',
          rows: menu.slice(0, 3).map((food) => ({ label: food.name, value: hasValue(food.price) ? formatRupiah(food.price) : null })),
        }
      : { label: 'Alamat', rows: [{ label: place.address ?? 'Alamat belum tercatat', value: distance }] },
    mapsUrl: safeLink(item.maps_url),
    category: place.category ?? null,
    foodType,
    tone: TYPE_STYLES[foodType]?.tone ?? toneForKey(place.id ?? item.item_id),
  }
}

/**
 * Respons API → keadaan hasil.
 * search  : POST /recommendations → kartu Top 5, `extra` = alternatif (peringkat 6–10), relaxed, understood.
 * surprise: POST /recommendations/surprise → satu kartu.
 */
export function resultFromResponse(data, mode) {
  if (mode === 'surprise') {
    return { cards: data?.item ? [itemToCard(data.item)] : [], extra: [], relaxed: false, understood: null }
  }
  return {
    cards: (data?.top ?? []).map(itemToCard),
    extra: (data?.alternatives ?? []).map(itemToCard),
    relaxed: Boolean(data?.relaxed),
    understood: data?.understood ?? null,
  }
}

/** Pesan toast saat backend melonggarkan radius/budget agar ada hasil; null bila tidak. */
export function relaxedNotice(relaxed) {
  return relaxed ? 'Radius diperluas biar ada hasil' : null
}

/** Ringkasan yang terbaca backend dari teks/slider, mis. "Budget Rp 25.000 · 3 km · tanpa pedas". */
export function understoodSummary(understood) {
  if (!understood) return null
  const parts = []
  if (hasValue(understood.budget_max)) parts.push(`Budget ${formatRupiah(understood.budget_max)}`)
  if (hasValue(understood.radius_km)) parts.push(`${String(understood.radius_km).replace('.', ',')} km`)
  if (understood.exclude_terms?.length) parts.push(`tanpa ${understood.exclude_terms.join(', ')}`)
  return parts.length ? parts.join(' · ') : null
}
