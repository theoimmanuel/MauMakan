import { HttpError } from '../utils/httpError.js'
import { transaction } from '../db/transaction.js'
import { applyFeedback } from '../ai/personalization.js'
import { findItem, setItemAction } from '../repositories/recommendation.repository.js'
import { upsertPlaceSwipe } from '../repositories/swipe.repository.js'
import { findProfile, upsertWeights } from '../repositories/tasteProfile.repository.js'

export function createSwipeService({ pool, preferenceSessions, now = () => new Date() }) {
  return {
    // Like/Skip hanya untuk tempat yang memang direkomendasikan di sesi milik user.
    // Sekaligus memperbarui profil selera user dari tag tempat itu (M7).
    async swipe(user, { sessionId, googlePlaceId, action }) {
      await preferenceSessions.findOwned(user, sessionId)
      return transaction(pool, async (db) => {
        const item = await findItem(db, sessionId, googlePlaceId)
        if (!item) throw new HttpError(404, 'Tempat ini tidak ada di rekomendasi sesi tersebut.')
        const swipe = await upsertPlaceSwipe(db, { sessionId, placeId: item.place_id, action })
        await setItemAction(db, item.id, action)
        const profile = await findProfile(db, user.id, item.tags)
        await upsertWeights(db, user.id, applyFeedback(profile, item.tags, { action, previousAction: item.action, now: now() }))
        return {
          session_id: sessionId, google_place_id: googlePlaceId, action: swipe.action, tags: item.tags, created_at: swipe.created_at,
        }
      })
    },
  }
}
