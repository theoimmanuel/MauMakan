import { HttpError } from '../utils/httpError.js'
import { findPlaceById } from '../repositories/place.repository.js'
import { deletePlaceFavorite, insertPlaceFavorite, listPlaceFavorites } from '../repositories/favorite.repository.js'
import { mapsUrl, toPlace } from './placeDisplay.service.js'

export function createFavoriteService({ pool }) {
  return {
    async list(user) {
      const rows = await listPlaceFavorites(pool, user.id)
      return rows.map((row) => ({ place: toPlace(row), maps_url: mapsUrl(row.latitude, row.longitude), created_at: row.created_at }))
    },

    async add(user, { placeId }) {
      const place = await findPlaceById(pool, placeId)
      if (!place) throw new HttpError(404, 'Tempat tidak ditemukan.')
      const inserted = await insertPlaceFavorite(pool, { userId: user.id, placeId })
      return {
        created: inserted !== null,
        favorite: { place: toPlace(place), maps_url: mapsUrl(place.latitude, place.longitude) },
      }
    },

    // Idempoten: menghapus favorit yang tidak ada tetap sukses.
    async remove(user, placeId) {
      return deletePlaceFavorite(pool, { userId: user.id, placeId })
    },
  }
}
