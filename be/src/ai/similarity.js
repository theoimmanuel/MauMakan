// Kemiripan vektor (A5). Fungsi murni.

// Cosine untuk vektor ternormalisasi = dot product. Hasil dijepit ke 0..1 (nilai negatif = tidak mirip).
export function cosine(a, b) {
  if (a.length !== b.length) throw new TypeError(`Panjang vektor berbeda: ${a.length} dan ${b.length}.`)
  let dot = 0
  for (let i = 0; i < a.length; i += 1) dot += a[i] * b[i]
  return Math.min(1, Math.max(0, dot))
}

// Kemiripan mentah model cenderung sempit (sekitar 0,6–0,8), jadi diregangkan ke 0..1 antar kandidat.
// null (tempat tanpa vektor) tetap null. Bila semua nilai sama, semuanya 0,5 (tidak membedakan).
export function minMaxNormalize(values) {
  const known = values.filter((value) => value !== null && value !== undefined)
  if (!known.length) return values.map(() => null)
  const min = Math.min(...known)
  const max = Math.max(...known)
  return values.map((value) => {
    if (value === null || value === undefined) return null
    return max - min < 1e-9 ? 0.5 : (value - min) / (max - min)
  })
}
