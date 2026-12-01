import { apiRequest } from './apiClient'

// Permintaan pertama bisa lebih lambat saat model embedding di server baru dimuat.
const TIMEOUT_MS = 30_000

/** Top 5 + alternatif: { session_id, understood, relaxed, top: Item[], alternatives: Item[] }. */
export function getRecommendations(sessionId, { signal } = {}) {
  return apiRequest('/recommendations', { method: 'POST', body: { session_id: sessionId }, signal, timeoutMs: TIMEOUT_MS })
}

/** 5 item berikutnya dari daftar tersimpan di server: { items: Item[], remaining }. `items` kosong = habis. */
export function getMoreRecommendations(sessionId, { signal } = {}) {
  return apiRequest('/recommendations/more', { method: 'POST', body: { session_id: sessionId }, signal, timeoutMs: TIMEOUT_MS })
}

/** Surprise Me untuk sesi mode surprise: { session_id, item: Item }. 404 = tidak ada tempat lain lagi. */
export function getSurprise(sessionId, { signal } = {}) {
  return apiRequest('/recommendations/surprise', { method: 'POST', body: { session_id: sessionId }, signal, timeoutMs: TIMEOUT_MS })
}
