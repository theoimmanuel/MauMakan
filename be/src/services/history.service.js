import { HttpError } from '../utils/httpError.js'
import { findItem } from '../repositories/recommendation.repository.js'
import { listTimeline, upsertChoice } from '../repositories/history.repository.js'

// Riwayat milik user (dicek dari token). Guest mendapat identitas baru setiap masuk sebagai guest,
// sehingga riwayatnya hanya berlaku selama sesi login guest itu.
export function createHistoryService({ pool, preferenceSessions, describePlaces }) {
  return {
    async list(user, { sessionId, limit, offset }) {
      if (sessionId) await preferenceSessions.findOwned(user, sessionId)
      // Ambil satu baris lebih untuk mengetahui apakah masih ada halaman berikutnya.
      const rows = await listTimeline(pool, { userId: user.id, sessionId, limit: limit + 1, offset })
      const page = rows.slice(0, limit)
      const places = await describePlaces(page)
      return {
        items: page.map((row, index) => ({
          ...places[index], action: row.action, session_id: row.session_id, created_at: row.created_at,
        })),
        has_more: rows.length > limit,
      }
    },

    // Tempat yang akhirnya dipilih (mis. saat membuka Google Maps), harus dari rekomendasi sesi itu.
    async choose(user, { sessionId, googlePlaceId }) {
      await preferenceSessions.findOwned(user, sessionId)
      const item = await findItem(pool, sessionId, googlePlaceId)
      if (!item) throw new HttpError(404, 'Tempat ini tidak ada di rekomendasi sesi tersebut.')
      const { chosen_at: createdAt } = await upsertChoice(pool, { userId: user.id, sessionId, placeId: item.place_id })
      return { session_id: sessionId, google_place_id: googlePlaceId, action: 'chosen', created_at: createdAt }
    },
  }
}
