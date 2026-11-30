import { HttpError } from '../utils/httpError.js'
import { findPlaceByGoogleId } from '../repositories/place.repository.js'
import { deletePlaceFavorite, insertPlaceFavorite, listPlaceFavorites } from '../repositories/favorite.repository.js'

export function createFavoriteService({ pool, describePlaces }) {
  return {
    async list(user) {
      const rows = await listPlaceFavorites(pool, user.id)
      const places = await describePlaces(rows)
      return rows.map((row, index) => ({ ...places[index], created_at: row.created_at }))
    },

    // Hanya tempat yang pernah muncul di rekomendasi (sudah ada di tabel places) yang bisa difavoritkan.
    async add(user, { googlePlaceId }) {
      const place = await findPlaceByGoogleId(pool, googlePlaceId)
      if (!place) throw new HttpError(404, 'Tempat tidak ditemukan.')
      const inserted = await insertPlaceFavorite(pool, { userId: user.id, placeId: place.id })
      return { created: inserted !== null, favorite: { id: googlePlaceId, placeId: place.id } }
    },

    // Idempoten: menghapus favorit yang tidak ada tetap sukses.
    async remove(user, googlePlaceId) {
      return deletePlaceFavorite(pool, { userId: user.id, googlePlaceId })
    },
  }
}
