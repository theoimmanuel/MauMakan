import { ping } from '../repositories/health.repository.js'

export function createHealthService({ pool }) {
  return {
    async check() {
      try {
        await ping(pool)
        return { healthy: true, database: 'ok' }
      } catch {
        return { healthy: false, database: 'unreachable' }
      }
    },
  }
}
