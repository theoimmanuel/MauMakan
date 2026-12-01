const rupiahNumber = new Intl.NumberFormat('id-ID')

/** 50000 → "Rp 50.000" */
export function formatRupiah(value) {
  return `Rp ${rupiahNumber.format(value)}`
}

/** Label budget dari slider: nilai maksimum ditampilkan sebagai "Rp 200.000+". */
export function formatBudget(value, max) {
  return value >= max ? `${formatRupiah(max)}+` : formatRupiah(value)
}

/** [15000, 25000] → "Rp 15.000 - 25.000"; satu harga → "Rp 15.000". */
export function formatPriceRange([low, high]) {
  if (low === high) return formatRupiah(low)
  return `${formatRupiah(low)} - ${rupiahNumber.format(high)}`
}

/** Meter → "350 m" atau "1,2 km". */
export function formatDistance(meters) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`
}

const clock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' })
const dayMonth = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
const dayMonthYear = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** Waktu riwayat: "Hari ini, 12.30", "Kemarin, 19.05", "28 Nov, 12.30", atau "3 Des 2025, 08.15". */
export function formatWhen(value, now = new Date()) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  const time = clock.format(date)
  if (days === 0) return `Hari ini, ${time}`
  if (days === 1) return `Kemarin, ${time}`
  const day = date.getFullYear() === now.getFullYear() ? dayMonth.format(date) : dayMonthYear.format(date)
  return `${day}, ${time}`
}
