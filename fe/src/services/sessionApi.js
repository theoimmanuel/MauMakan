import { apiRequest } from './apiClient'

/**
 * Menyimpan satu input preferensi (POST /sessions, kontrak docs/PENYESUAIAN-FE-BE.md bagian 4).
 * @param {{ mode: 'search' | 'surprise', budget_max?: number | null, food_type?: string | null, mood?: string[],
 *           query_text?: string | null, radius_km?: number | null, lat?: number | null, lng?: number | null,
 *           location_text?: string | null }} preferences
 * @returns {Promise<string>} session_id
 */
export async function createSession(preferences) {
  const data = await apiRequest('/sessions', { method: 'POST', body: preferences })
  return data.session_id
}
