// Radius rata-rata bumi (IUGG), meter.
export const EARTH_RADIUS_METERS = 6_371_008.8

export function isValidCoordinate(point) {
  return point !== null && typeof point === 'object'
    && Number.isFinite(point.lat) && Number.isFinite(point.lng)
    && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
}

const toRadians = (degrees) => (degrees * Math.PI) / 180

// Jarak lingkaran besar (Haversine) antara dua titik { lat, lng }, dalam meter.
export function haversineMeters(from, to) {
  if (!isValidCoordinate(from) || !isValidCoordinate(to)) {
    throw new TypeError('Koordinat harus { lat: -90..90, lng: -180..180 }.')
  }
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)))
}

const METERS_PER_DEGREE_LAT = (Math.PI * EARTH_RADIUS_METERS) / 180

// Kotak pembatas di sekitar titik (untuk filter SQL kasar sebelum Haversine).
// Lebih besar sedikit dari lingkaran radius, jadi tidak ada titik di dalam radius yang terbuang.
export function boundingBox(center, radiusMeters) {
  if (!isValidCoordinate(center)) throw new TypeError('Koordinat harus { lat: -90..90, lng: -180..180 }.')
  const dLat = radiusMeters / METERS_PER_DEGREE_LAT
  const cosLat = Math.max(Math.cos(toRadians(center.lat)), 1e-6)
  const dLng = Math.min(180, dLat / cosLat)
  return {
    minLat: Math.max(-90, center.lat - dLat),
    maxLat: Math.min(90, center.lat + dLat),
    minLng: center.lng - dLng,
    maxLng: center.lng + dLng,
  }
}
