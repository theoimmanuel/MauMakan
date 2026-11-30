// Pemilihan untuk alternatif ("Bukan ini") dan Surprise Me.
import { kindOf } from './personalization.js'

// Alternatif: dari beberapa kandidat teratas, utamakan yang jenisnya berbeda dari tempat yang baru ditolak.
export const VARIETY_WINDOW = 5
export const SURPRISE_TOP_N = 10
const MIN_WEIGHT = 0.01

// candidates: urut rank, masing-masing punya tags. Mengembalikan kandidat terpilih atau null.
export function pickVaried(candidates, previousTags = []) {
  if (!candidates.length) return null
  const previousKind = kindOf(previousTags)
  if (!previousKind) return candidates[0]
  return candidates.slice(0, VARIETY_WINDOW).find((candidate) => kindOf(candidate.tags ?? []) !== previousKind) ?? candidates[0]
}

// Pilihan acak berbobot: peluang sebanding dengan weightOf(item). random() menghasilkan [0, 1).
export function pickWeighted(items, weightOf, random = Math.random) {
  if (!items.length) return null
  const weights = items.map((item) => Math.max(MIN_WEIGHT, weightOf(item)))
  let target = random() * weights.reduce((sum, weight) => sum + weight, 0)
  for (const [index, weight] of weights.entries()) {
    target -= weight
    if (target < 0) return items[index]
  }
  return items.at(-1)
}

// Top-N menurut bobot, seri diacak (agar tanpa profil tidak selalu memilih urutan abjad), lalu acak berbobot.
export function pickWeightedFromTop(items, weightOf, { n = SURPRISE_TOP_N, random = Math.random } = {}) {
  const top = items
    .map((item) => ({ item, weight: weightOf(item), tieBreak: random() }))
    .sort((a, b) => b.weight - a.weight || a.tieBreak - b.tieBreak)
    .slice(0, n)
  return pickWeighted(top, (entry) => entry.weight, random)?.item ?? null
}
