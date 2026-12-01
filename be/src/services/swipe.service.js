import { HttpError } from '../utils/httpError.js'
import { transaction } from '../db/transaction.js'
import { findItemForUser, setItemAction } from '../repositories/recommendation.repository.js'
import { upsertPlaceSwipe } from '../repositories/swipe.repository.js'

// Like/Skip hanya untuk evaluasi (metrik % Like di Top 5); tidak membentuk profil selera.
export function createSwipeService({ pool }) {
  return {
    async swipe(user, { itemId, action }) {
      return transaction(pool, async (db) => {
        const item = await findItemForUser(db, itemId, user.id)
        if (!item) throw new HttpError(404, 'Item rekomendasi tidak ditemukan.')
        const swipe = await upsertPlaceSwipe(db, { sessionId: item.session_id, placeId: item.place_id, action })
        await setItemAction(db, item.id, action)
        return { item_id: item.id, place_id: item.place_id, action: swipe.action, created_at: swipe.created_at }
      })
    },
  }
}
