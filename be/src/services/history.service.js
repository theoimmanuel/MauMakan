import { HttpError } from '../utils/httpError.js'
import { findItemForUser } from '../repositories/recommendation.repository.js'
import { listTimeline, upsertChoice } from '../repositories/history.repository.js'
import { mapsUrl, toPlace } from './placeDisplay.service.js'

// Riwayat milik user (dicek dari token). Guest mendapat identitas baru setiap masuk sebagai guest,
// sehingga riwayatnya hanya berlaku selama sesi login guest itu.
export function createHistoryService({ pool, preferenceSessions }) {
  return {
    async list(user, { sessionId, limit, offset }) {
      if (sessionId) await preferenceSessions.findOwned(user, sessionId)
      // Ambil satu baris lebih untuk mengetahui apakah masih ada halaman berikutnya.
      const rows = await listTimeline(pool, { userId: user.id, sessionId, limit: limit + 1, offset })
      return {
        items: rows.slice(0, limit).map((row) => ({
          place: toPlace(row),
          maps_url: mapsUrl(row.latitude, row.longitude),
          action: row.action,
          session_id: row.session_id,
          created_at: row.created_at,
        })),
        has_more: rows.length > limit,
      }
    },

    // Tempat yang akhirnya dipilih, harus item rekomendasi milik user.
    async choose(user, { itemId }) {
      const item = await findItemForUser(pool, itemId, user.id)
      if (!item) throw new HttpError(404, 'Item rekomendasi tidak ditemukan.')
      const { chosen_at: createdAt } = await upsertChoice(pool, { userId: user.id, sessionId: item.session_id, placeId: item.place_id })
      return { item_id: item.id, place_id: item.place_id, action: 'chosen', created_at: createdAt }
    },
  }
}
