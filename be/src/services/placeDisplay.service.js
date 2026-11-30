// Database hanya menyimpan Google Place ID (kebijakan Places API), jadi nama dan alamat untuk
// riwayat/favorit diambil dari Place Details saat dibaca. Nama lokal di tabel places (data milik
// MauMakan sendiri) dipakai bila ada. Kegagalan Google tidak menggagalkan daftar: item tetap
// dikirim dengan name/address null.
export const DETAILS_CONCURRENCY = 5

export function createPlaceDisplay({ getPlaceDetails, logger }) {
  async function fetchDetails(googlePlaceIds) {
    const details = new Map()
    for (let i = 0; i < googlePlaceIds.length; i += DETAILS_CONCURRENCY) {
      const batch = googlePlaceIds.slice(i, i + DETAILS_CONCURRENCY)
      const results = await Promise.allSettled(batch.map((id) => getPlaceDetails(id)))
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') details.set(batch[index], result.value)
        else logger?.warn('Place details unavailable', { status: result.reason?.status ?? result.reason?.name })
      })
    }
    return details
  }

  // rows: [{ google_place_id, place_id, name, address }] → bentuk tempat untuk respons API.
  return async function describePlaces(rows) {
    const missing = [...new Set(rows.filter((row) => !row.name).map((row) => row.google_place_id))]
    const details = await fetchDetails(missing)
    return rows.map((row) => {
      const google = details.get(row.google_place_id)
      return {
        id: row.google_place_id,
        placeId: row.place_id,
        name: row.name ?? google?.name ?? null,
        address: row.address ?? google?.address ?? null,
        coordinates: google?.coordinates ?? null,
        googleMapsUri: google?.googleMapsUri ?? null,
      }
    })
  }
}
