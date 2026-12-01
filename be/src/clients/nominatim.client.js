import { HttpError } from '../utils/httpError.js'

// Teks lokasi → koordinat, tanpa Google: daftar titik populer dulu, lalu Nominatim (OpenStreetMap).
// Kebijakan pemakaian Nominatim (operations.osmfoundation.org/policies/nominatim): maksimal 1 permintaan
// per detik, User-Agent yang mengenali aplikasi, hasil di-cache, dan tidak untuk autocomplete.
// Karena itu geocoder ini hanya dipanggil saat POST /sessions, antreannya serial dengan jeda ≥ 1,1 detik,
// dan hasilnya (termasuk "tidak ditemukan") disimpan di memori.

export const SEARCH_URL = 'https://nominatim.openstreetmap.org/search'
// Kotak DIY (kiri, atas, kanan, bawah): hasil di luar DIY tidak dipakai.
export const DIY_VIEWBOX = '110.0,-7.53,110.85,-8.25'
const USER_AGENT = 'MauMakan/1.0 (proyek kuliah rekomendasi tempat makan DIY)'
export const MIN_INTERVAL_MS = 1100
export const CACHE_SIZE = 500
const TIMEOUT_MS = 8000

// Titik populer: pilihan cepat tanpa memanggil Nominatim. Koordinat dari Nominatim (30 Nov 2026).
export const POPULAR_LOCATIONS = Object.freeze([
  { label: 'UGM', names: ['ugm', 'universitas gadjah mada', 'gadjah mada', 'kampus ugm'], lat: -7.7693966, lng: 110.3804236 },
  { label: 'UNY', names: ['uny', 'universitas negeri yogyakarta', 'kampus uny'], lat: -7.7730335, lng: 110.3838155 },
  { label: 'Malioboro', names: ['malioboro', 'jalan malioboro', 'jl malioboro'], lat: -7.7952921, lng: 110.3657274 },
  { label: 'Tugu Jogja', names: ['tugu', 'tugu jogja', 'tugu yogyakarta', 'tugu yogya'], lat: -7.7829099, lng: 110.3670713 },
  { label: 'Godean', names: ['godean', 'godean sleman'], lat: -7.7674666, lng: 110.2960501 },
  { label: 'Bantul', names: ['bantul', 'bantul kota', 'alun alun bantul', 'alun-alun bantul'], lat: -7.8877548, lng: 110.3273784 },
])

export const normalizeLocationText = (text) => text.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim()

export function findPopularLocation(text) {
  const key = normalizeLocationText(text)
  const found = POPULAR_LOCATIONS.find((place) => place.names.includes(key))
  return found ? { lat: found.lat, lng: found.lng, address: found.label } : null
}

export function createNominatimGeocoder({
  fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), now = () => Date.now(),
} = {}) {
  const cache = new Map()
  let queue = Promise.resolve()
  let lastCall = -Infinity

  async function search(text) {
    const wait = lastCall + MIN_INTERVAL_MS - now()
    if (wait > 0) await sleep(wait)
    lastCall = now()
    const url = new URL(SEARCH_URL)
    url.search = new URLSearchParams({
      q: text, format: 'jsonv2', limit: '1', countrycodes: 'id', viewbox: DIY_VIEWBOX, bounded: '1', 'accept-language': 'id',
    })
    let response
    try {
      response = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch {
      throw new HttpError(503, 'Layanan pencarian lokasi tidak bisa dihubungi. Pakai GPS atau coba lagi nanti.')
    }
    if (!response.ok) {
      throw new HttpError(503, 'Layanan pencarian lokasi sedang sibuk. Pakai GPS atau coba lagi nanti.')
    }
    const [first] = await response.json()
    const lat = Number(first?.lat)
    const lng = Number(first?.lon)
    if (!first || !Number.isFinite(lat) || !Number.isFinite(lng)) return null
    return { lat, lng, address: typeof first.display_name === 'string' ? first.display_name : null }
  }

  return async function geocode(text) {
    const popular = findPopularLocation(text)
    if (popular) return popular
    const key = normalizeLocationText(text)
    if (cache.has(key)) return cache.get(key)
    // Antrean serial: dua permintaan bersamaan tetap berjarak ≥ MIN_INTERVAL_MS.
    const result = queue.then(() => search(text))
    queue = result.catch(() => {})
    const found = await result
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value)
    cache.set(key, found)
    return found
  }
}
