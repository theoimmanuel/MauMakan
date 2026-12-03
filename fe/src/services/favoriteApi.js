import { apiRequest } from './apiClient'

/** Daftar tempat favorit, terbaru dulu: [{ place, maps_url, created_at }]. */
export async function listFavorites({ signal } = {}) {
  const data = await apiRequest('/favorites', { signal })
  return data?.favorites ?? []
}

/** Simpan tempat ke favorit. `created` false berarti sudah ada sebelumnya (HTTP 200, bukan 201). */
export async function addFavorite(placeId) {
  const { status, data } = await apiRequest('/favorites', {
    method: 'POST',
    body: { place_id: placeId },
    includeStatus: true,
  })
  return { created: status === 201, favorite: data.favorite }
}

/** Hapus tempat dari favorit. Idempoten: menghapus yang sudah tidak ada tetap sukses. */
export function removeFavorite(placeId) {
  return apiRequest(`/favorites/${encodeURIComponent(placeId)}`, { method: 'DELETE' })
}
