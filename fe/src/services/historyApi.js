import { apiRequest } from './apiClient'

/** Jumlah item riwayat per halaman (backend: 1-50, bawaan 20). */
export const HISTORY_PAGE_SIZE = 20

/**
 * Linimasa milik pengguna, terbaru dulu: Like/Skip dan tempat yang dipilih.
 * Hasil: { items: [{ place, maps_url, action, session_id, created_at }], has_more }
 */
export function listHistory({ limit = HISTORY_PAGE_SIZE, offset = 0, signal } = {}) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  return apiRequest(`/history?${query}`, { signal })
}

/** Catat item yang akhirnya dipilih (mis. saat membuka rute di Google Maps). */
export function recordChoice({ itemId }) {
  return apiRequest('/history', { method: 'POST', body: { item_id: itemId } })
}
