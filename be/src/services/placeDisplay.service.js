// Bentuk tempat dan item rekomendasi untuk respons API (kontrak docs/PENYESUAIAN-FE-BE.md bagian 4).
// Semua data dari database sendiri (OSM + enrichment); tidak ada panggilan ke layanan luar.

// Tautan Google Maps dari koordinat saja: tanpa API key dan tanpa billing.
export function mapsUrl(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
}

// Baris places (kolom PLACE_COLUMNS) → objek place.
export function toPlace(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category ?? null,
    cuisine: row.cuisine ?? null,
    address: row.address ?? null,
    lat: row.latitude ?? null,
    lng: row.longitude ?? null,
    food_types: row.food_types ?? [],
    mood_tags: row.mood_tags ?? [],
    price_min: row.price_min ?? null,
    price_max: row.price_max ?? null,
  }
}

// Menu lokal (foods + food_places) → [{ food_id, name, price }]. price boleh null.
export const toMenu = (menu = []) => menu.map((item) => ({ food_id: item.id, name: item.name, price: item.price ?? null }))

/**
 * Item rekomendasi. match_percent dari skor backend (dibulatkan); null untuk Surprise Me (tanpa skor).
 * distance_m null bila sesi tanpa lokasi. Tidak ada field alasan.
 */
export function toItem({ itemId, role, rank, score, distanceMeters, place, menu }) {
  return {
    item_id: itemId,
    role,
    rank,
    match_percent: role === 'surprise' || score === null || score === undefined ? null : Math.round(score),
    distance_m: Number.isFinite(distanceMeters) ? Math.round(distanceMeters) : null,
    maps_url: mapsUrl(place.latitude, place.longitude),
    place: toPlace(place),
    menu: toMenu(menu),
  }
}
