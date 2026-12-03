// Urutan akhir (A5): Top 5 + alternatif, dan pilihan Surprise Me. Fungsi murni.
import { placeTags } from './scoring.js'

export const TOP_N = 5
// Daftar yang disimpan per sesi (peringkat 1–5 = top, 6–20 = alt). Respons pertama memuat 10 teratas.
export const MAX_ITEMS = 20
export const FIRST_ALTERNATIVES = 5
// Alternatif tidak boleh lebih dari 2 berturut-turut bertipe makanan sama.
export const MAX_SAME_KIND_RUN = 2

// Jenis tempat untuk variasi: tipe makanan (enrichment/menu), atau cuisine OSM pertama. null = tidak diketahui.
export function kindOf(place) {
  const { types } = placeTags(place)
  if (types.length) return types[0]
  const cuisine = typeof place.cuisine === 'string' ? place.cuisine.split(/[;,]/)[0].trim().toLowerCase() : ''
  return cuisine || null
}

const byScore = (a, b) => b.score - a.score
  || (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity)
  || String(a.id).localeCompare(String(b.id))

// Apakah menambah `kind` setelah `list` membuat lebih dari MAX_SAME_KIND_RUN berturut-turut?
function breaksRun(list, kind) {
  if (!kind || list.length < MAX_SAME_KIND_RUN) return false
  return list.slice(-MAX_SAME_KIND_RUN).every((item) => kindOf(item) === kind)
}

/**
 * scored: kandidat dengan `score` → maksimal `limit` item urut, masing-masing { ...kandidat, rank, role }.
 * Himpunan item = `limit` skor tertinggi (variasi tidak memasukkan kandidat berskor lebih rendah).
 * Top 5 murni menurut skor; urutan alternatif di dalam himpunan itu divariasikan: tiap posisi diisi
 * kandidat berskor tertinggi yang tidak membuat lebih dari 2 berturut-turut sejenis (bila ada).
 */
export function rankCandidates(scored, { limit = MAX_ITEMS } = {}) {
  const sorted = [...scored].sort(byScore).slice(0, limit)
  const top = sorted.slice(0, TOP_N)
  const rest = sorted.slice(TOP_N)
  const alternatives = []
  while (rest.length) {
    const index = rest.findIndex((item) => !breaksRun([...top, ...alternatives], kindOf(item)))
    alternatives.push(rest.splice(index === -1 ? 0 : index, 1)[0])
  }
  return [...top, ...alternatives].map((item, index) => ({ ...item, rank: index + 1, role: index < TOP_N ? 'top' : 'alt' }))
}

/**
 * Surprise Me tanpa embedding dan tanpa preferensi.
 * Dengan lokasi (distanceMeters diketahui): acak berbobot 1/(1 + jarak km), jadi yang dekat lebih mungkin.
 * Tanpa lokasi: acak merata. random() menghasilkan [0, 1).
 */
export function pickSurprise(candidates, random = Math.random) {
  if (!candidates.length) return null
  const weights = candidates.map((item) => (Number.isFinite(item.distanceMeters) ? 1 / (1 + item.distanceMeters / 1000) : 1))
  let target = random() * weights.reduce((sum, weight) => sum + weight, 0)
  for (const [index, weight] of weights.entries()) {
    target -= weight
    if (target < 0) return candidates[index]
  }
  return candidates.at(-1)
}
