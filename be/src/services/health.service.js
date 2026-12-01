import { ping } from '../repositories/health.repository.js'

// model: status model embedding ('ready' | 'loading' | 'idle' | 'error' | 'disabled'). Model yang belum siap
// tidak membuat server tidak sehat: rekomendasi tetap jalan tanpa kemiripan makna.
export function createHealthService({ pool, embedder }) {
  return {
    async check() {
      const model = embedder?.status ?? 'disabled'
      try {
        await ping(pool)
        return { healthy: true, database: 'ok', model }
      } catch {
        return { healthy: false, database: 'unreachable', model }
      }
    },
  }
}
