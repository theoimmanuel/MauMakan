import { HttpError } from '../utils/httpError.js'
import { haversineMeters } from '../utils/geo.js'
import { insertPreferenceSession, findPreferenceSessionForUser } from '../repositories/preferenceSession.repository.js'

function toApi(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    budget_min: row.budget_min,
    budget_max: row.budget_max,
    food_type: row.food_type,
    mood: row.mood,
    location: row.location_lat === null ? null : { lat: row.location_lat, lng: row.location_lng },
    created_at: row.created_at,
  }
}

// Jarak (meter) dari lokasi sesi ke titik { lat, lng }; null jika sesi tanpa lokasi (Surprise Me).
export function distanceFromSession(session, point) {
  return session.location ? haversineMeters(session.location, point) : null
}

export function createPreferenceSessionService({ pool, geocode }) {
  return {
    // input berasal dari validators/preference.validator.js.
    async create(user, input) {
      let coordinates = null
      if (input.location?.text) {
        coordinates = await geocode(input.location.text)
        if (!coordinates) throw new HttpError(422, 'Lokasi tidak ditemukan. Coba tulis nama daerah atau alamat yang lebih jelas.')
      } else if (input.location) {
        coordinates = input.location
      }
      const row = await insertPreferenceSession(pool, {
        // Guest juga punya id user sendiri, sehingga sesi tetap bisa dicek kepemilikannya.
        userId: user.id,
        budgetMin: input.budgetMin,
        budgetMax: input.budgetMax,
        foodType: input.foodType,
        mood: input.mood,
        lat: coordinates?.lat ?? null,
        lng: coordinates?.lng ?? null,
      })
      return { ...toApi(row), mode: input.mode }
    },

    // Untuk M4/M5: ambil sesi milik user; 404 jika tidak ada atau milik orang lain.
    async findOwned(user, id) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? '')) {
        throw new HttpError(404, 'Sesi preferensi tidak ditemukan.')
      }
      const row = await findPreferenceSessionForUser(pool, { id, userId: user.id })
      if (!row) throw new HttpError(404, 'Sesi preferensi tidak ditemukan.')
      return toApi(row)
    },
  }
}
