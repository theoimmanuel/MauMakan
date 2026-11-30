import { HttpError } from '../utils/httpError.js'

const SEARCH_TEXT_URL = 'https://places.googleapis.com/v1/places:searchText'
const restaurantFields = ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount',
  'priceLevel', 'googleMapsUri', 'primaryTypeDisplayName', 'attributions']
export const MAX_PLACES = 20
// Radius bias lokasi: hasil dalam ±5 km diutamakan, tetapi tidak dibatasi.
export const BIAS_RADIUS_METERS = 5000

function toCoordinates(location) {
  const { latitude: lat, longitude: lng } = location ?? {}
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

// Satu panggilan ke Places API (New) dengan field mask eksplisit, batas 10 detik,
// dan error Google yang disamarkan (429 → 503, gagal → 502, timeout → 504).
// notFound: nilai yang dikembalikan untuk HTTP 404 (undefined = 404 dianggap gagal).
async function callPlaces({ apiKey, fetchImpl, url, method, fieldMask, body, notFound }) {
  if (!apiKey?.trim()) throw new HttpError(503, 'Layanan tempat makan belum dikonfigurasi.')
  try {
    const response = await fetchImpl(url, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.status === 404 && notFound !== undefined) return notFound
    if (!response.ok) {
      throw new HttpError(response.status === 429 ? 503 : 502,
        response.status === 429 ? 'Layanan tempat makan sedang sibuk. Coba lagi nanti.' : 'Gagal mengambil data tempat makan. Coba lagi nanti.')
    }
    const data = await response.json()
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid response')
    return data
  } catch (error) {
    if (error instanceof HttpError) throw error
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new HttpError(504, 'Pencarian terlalu lama. Silakan coba lagi.')
    }
    throw new HttpError(502, 'Tidak dapat menghubungi layanan tempat makan. Coba lagi nanti.')
  }
}

async function searchText({ apiKey, fetchImpl, fields, body }) {
  const data = await callPlaces({
    apiKey, fetchImpl, url: SEARCH_TEXT_URL, method: 'POST',
    fieldMask: fields.map((field) => `places.${field}`).join(','),
    body: { languageCode: 'id', regionCode: 'ID', ...body },
  })
  if ((data.places !== undefined && !Array.isArray(data.places)) || data.places?.some((place) => !place || typeof place !== 'object')) {
    throw new HttpError(502, 'Tidak dapat menghubungi layanan tempat makan. Coba lagi nanti.')
  }
  return data.places ?? []
}

// apiKey diberikan oleh server.js dari config/env.js.
// searchPlaces({ near: { lat, lng } }) → restoran di sekitar koordinat (bias lokasi).
// searchPlaces({ location: 'Sleman' }) → pencarian teks saja (jalur lama).
export function createGooglePlacesClient({ apiKey = '', fetchImpl = fetch } = {}) {
  return async function searchPlaces({ location, near } = {}) {
    let query
    if (near !== undefined) {
      if (!toCoordinates({ latitude: near?.lat, longitude: near?.lng })) {
        throw new HttpError(400, 'Koordinat tidak valid: lat -90..90 dan lng -180..180 berupa angka.')
      }
      query = { textQuery: 'restoran', locationBias: { circle: {
        center: { latitude: near.lat, longitude: near.lng }, radius: BIAS_RADIUS_METERS,
      } } }
    } else {
      if (typeof location !== 'string' || !location.trim() || location.trim().length > 200) {
        throw new HttpError(400, 'Isi lokasi pencarian dengan 1–200 karakter.')
      }
      query = { textQuery: `restoran di ${location.trim()}` }
    }
    const places = await searchText({ apiKey, fetchImpl, fields: restaurantFields, body: {
      ...query, includedType: 'restaurant', strictTypeFiltering: true, pageSize: MAX_PLACES,
    } })
    if (places.some((place) => typeof place.id !== 'string')) {
      throw new HttpError(502, 'Tidak dapat menghubungi layanan tempat makan. Coba lagi nanti.')
    }
    return { places: places.map((place) => ({
      id: place.id,
      name: place.displayName?.text || 'Nama tempat tidak tersedia',
      address: place.formattedAddress || null,
      // Bukan "location": frontend lama menampilkan food.location sebagai teks.
      coordinates: toCoordinates(place.location),
      category: place.primaryTypeDisplayName?.text || null,
      rating: place.rating ?? null,
      userRatingCount: place.userRatingCount ?? null,
      priceLevel: place.priceLevel ?? null,
      googleMapsUri: place.googleMapsUri ?? null,
      attributions: place.attributions ?? [],
    })).slice(0, MAX_PLACES) }
  }
}

// Teks lokasi → koordinat dari hasil teratas Google Places. null jika tidak ditemukan.
export function createGooglePlacesGeocoder({ apiKey = '', fetchImpl = fetch } = {}) {
  return async function geocode(text) {
    const [place] = await searchText({ apiKey, fetchImpl, fields: ['location', 'formattedAddress'], body: {
      textQuery: text, pageSize: 1,
    } })
    if (!place) return null
    const coordinates = toCoordinates(place.location)
    if (!coordinates) throw new HttpError(502, 'Tidak dapat menghubungi layanan tempat makan. Coba lagi nanti.')
    return { ...coordinates, address: place.formattedAddress ?? null }
  }
}

export const GOOGLE_PLACE_ID = /^[A-Za-z0-9_-]{1,255}$/

// Place Details (New): konten tampilan untuk satu Place ID. null jika Google tidak mengenal ID itu.
// Dipakai riwayat dan favorit, karena database hanya menyimpan Place ID.
export function createGooglePlaceDetailsClient({ apiKey = '', fetchImpl = fetch } = {}) {
  return async function getPlaceDetails(googlePlaceId) {
    if (!GOOGLE_PLACE_ID.test(googlePlaceId ?? '')) throw new HttpError(400, 'Google Place ID tidak valid.')
    const place = await callPlaces({
      apiKey, fetchImpl, method: 'GET', notFound: null,
      url: `https://places.googleapis.com/v1/places/${googlePlaceId}?languageCode=id&regionCode=ID`,
      fieldMask: 'id,displayName,formattedAddress,location,googleMapsUri',
    })
    if (place === null) return null
    return {
      name: place.displayName?.text || null,
      address: place.formattedAddress || null,
      coordinates: toCoordinates(place.location),
      googleMapsUri: place.googleMapsUri ?? null,
    }
  }
}
