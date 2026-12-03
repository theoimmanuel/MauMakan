import { HttpError } from '../utils/httpError.js'
import { UUID } from '../validators/common.validator.js'
import { insertPreferenceSession, findPreferenceSessionForUser } from '../repositories/preferenceSession.repository.js'

function toSession(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    mode: row.mode,
    budget_max: row.budget_max,
    food_type: row.food_type,
    mood: row.mood,
    query_text: row.query_text,
    radius_km: row.radius_km,
    location: row.location_lat === null ? null : { lat: row.location_lat, lng: row.location_lng },
    created_at: row.created_at,
  }
}

export function createPreferenceSessionService({ pool, geocode }) {
  async function resolveLocation(location) {
    if (!location) return null
    if (!location.text) return location
    const found = await geocode(location.text)
    if (!found) {
      throw new HttpError(422, 'Lokasi tidak ditemukan di DIY. Coba tulis nama daerah atau kampus yang lebih jelas, atau pakai GPS.')
    }
    return { lat: found.lat, lng: found.lng }
  }

  return {
    // input berasal dari validators/preference.validator.js.
    async create(user, input) {
      const coordinates = await resolveLocation(input.location)
      const row = await insertPreferenceSession(pool, {
        // Guest juga punya id user sendiri, sehingga sesi tetap bisa dicek kepemilikannya.
        userId: user.id,
        mode: input.mode,
        budgetMax: input.budgetMax,
        foodType: input.foodType,
        mood: input.mood,
        queryText: input.queryText,
        radiusKm: input.radiusKm,
        lat: coordinates?.lat ?? null,
        lng: coordinates?.lng ?? null,
      })
      return toSession(row)
    },

    // Sesi milik user; 404 jika tidak ada atau milik orang lain.
    async findOwned(user, id) {
      if (!UUID.test(id ?? '')) throw new HttpError(404, 'Sesi preferensi tidak ditemukan.')
      const row = await findPreferenceSessionForUser(pool, { id, userId: user.id })
      if (!row) throw new HttpError(404, 'Sesi preferensi tidak ditemukan.')
      return toSession(row)
    },
  }
}
