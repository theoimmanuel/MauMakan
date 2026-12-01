import { apiRequest } from './apiClient'

/** Like/Skip untuk satu item rekomendasi (POST /swipes). */
export function sendSwipe({ itemId, action }) {
  return apiRequest('/swipes', { method: 'POST', body: { item_id: itemId, action } })
}
