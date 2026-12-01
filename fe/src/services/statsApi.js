import { apiRequest } from './apiClient'

/** Statistik Profil dari server: { liked, skipped, chosen, favorites, top_mood }. */
export async function getStats({ signal } = {}) {
  const data = await apiRequest('/stats', { signal })
  return data.stats
}
