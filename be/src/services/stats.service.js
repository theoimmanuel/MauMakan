import { countActivity, topLikedMood } from '../repositories/stats.repository.js'

// Statistik Profil. top_mood hanya untuk julukan di tampilan; tidak memengaruhi rekomendasi.
export function createStatsService({ pool }) {
  return {
    async show(user) {
      const [counts, topMood] = await Promise.all([countActivity(pool, user.id), topLikedMood(pool, user.id)])
      return { ...counts, top_mood: topMood }
    },
  }
}
