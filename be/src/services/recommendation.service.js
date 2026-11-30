import { HttpError } from '../utils/httpError.js'
import { haversineMeters } from '../utils/geo.js'
import { transaction } from '../db/transaction.js'
import { MAX_PLACES } from '../clients/googlePlaces.client.js'
import { rankPlaces, TOP_N } from '../ai/scoring.js'
import { buildReason } from '../ai/reason.js'
import { foodTags, profileScore } from '../ai/personalization.js'
import { pickWeighted, pickWeightedFromTop, pickVaried, SURPRISE_TOP_N, VARIETY_WINDOW } from '../ai/selection.js'
import { upsertGooglePlaceIds } from '../repositories/place.repository.js'
import { findAllFoods, findMenusByPlaceIds } from '../repositories/food.repository.js'
import { findProfile } from '../repositories/tasteProfile.repository.js'
import * as items from '../repositories/recommendation.repository.js'

// Bentuk ringkas rincian skor untuk respons API: { budget: 1, distance: 0.85, ... }.
const compactBreakdown = (breakdown) =>
  Object.fromEntries(Object.entries(breakdown).map(([name, component]) => [name, component.value]))
const NO_PREFERENCES = { budget_min: null, budget_max: null, food_type: null, mood: null }

export function createRecommendationService({ pool, searchPlaces, preferenceSessions, swipes, random = Math.random, now = () => new Date() }) {
  // Jalur lama { location: 'teks' } dibuatkan sesi preferensi baru, supaya hasilnya juga tersimpan.
  function resolveSession(user, input) {
    if (input.sessionId) return preferenceSessions.findOwned(user, input.sessionId)
    return preferenceSessions.create(user, {
      mode: 'preference', budgetMin: null, budgetMax: null, foodType: null, mood: null, location: { text: input.location },
    })
  }

  // Kandidat Google (bias ke lokasi sesi) + menu lokal → skor (termasuk profil selera) → simpan semua.
  async function rankAndSave(user, session, preferences) {
    const { places: found } = await searchPlaces({ near: session.location })
    // Google seharusnya tidak mengembalikan duplikat, tetapi upsert massal mensyaratkan ID unik.
    const places = [...new Map(found.map((place) => [place.id, place])).values()].slice(0, MAX_PLACES)
    const profile = await findProfile(pool, user.id)

    return transaction(pool, async (db) => {
      await items.lockSession(db, session.id)
      if (await items.countItemsWithAction(db, session.id)) {
        throw new HttpError(409, 'Sesi ini sudah punya feedback. Buat sesi baru untuk mencari ulang.')
      }
      const localIds = await upsertGooglePlaceIds(db, places.map((place) => place.id))
      const menus = await findMenusByPlaceIds(db, [...localIds.values()])
      const candidates = places.map((place) => {
        const placeId = localIds.get(place.id)
        return {
          ...place,
          placeId,
          distanceMeters: place.coordinates ? Math.round(haversineMeters(session.location, place.coordinates)) : null,
          foods: menus.get(placeId),
        }
      })
      const ranked = rankPlaces(candidates, preferences, { profile, now: now() })
        .map((place) => ({ ...place, reason: buildReason(place.scoreBreakdown) }))

      // Pencarian ulang untuk sesi yang sama (mis. "Coba lagi") menggantikan hasil sebelumnya.
      await items.deleteItems(db, session.id)
      await items.insertItems(db, session.id, ranked.map((place) => ({ ...place, googlePlaceId: place.id })))
      return ranked.map((place) => ({ ...place, scoreBreakdown: compactBreakdown(place.scoreBreakdown) }))
    })
  }

  function requireLocation(session) {
    if (!session.location) {
      throw new HttpError(422, 'Sesi ini tidak punya lokasi. Isi lokasi untuk mencari tempat makan.')
    }
  }

  return {
    // Top 5 + sisa kandidat sebagai alternatif. Frontend menampilkan alternatif dari respons ini,
    // sehingga "Bukan ini" cukup mengirim Place ID berikutnya tanpa memanggil Google lagi.
    async recommend(user, input) {
      const session = await resolveSession(user, input)
      requireLocation(session)
      const ranked = await rankAndSave(user, session, session)
      return { sessionId: session.id, places: ranked.slice(0, TOP_N), alternatives: ranked.slice(TOP_N) }
    },

    // "Bukan ini": catat Skip untuk tempat yang ditolak, lalu ambil urutan berikutnya dari
    // recommendation_items (tanpa Google), diutamakan yang jenisnya berbeda.
    async next(user, { sessionId, googlePlaceId }) {
      const rejected = await swipes.swipe(user, { sessionId, googlePlaceId, action: 'skip' })
      const candidates = await items.findOpenItems(pool, sessionId, { excludeGooglePlaceId: googlePlaceId, limit: VARIETY_WINDOW })
      const pick = pickVaried(candidates, rejected.tags)
      const open = await items.countOpenItems(pool, sessionId)
      return {
        rejected: googlePlaceId,
        next: pick && {
          id: pick.google_place_id,
          rank: pick.rank,
          score: pick.score,
          reason: pick.reason,
          scoreBreakdown: compactBreakdown(pick.score_breakdown),
          tags: pick.tags,
        },
        remaining: Math.max(0, open - (pick ? 1 : 0)),
      }
    },

    // Surprise Me: tanpa preferensi, lokasi opsional.
    // Dengan lokasi → acak berbobot skor dari Top-N tempat. Tanpa lokasi → acak berbobot profil dari katalog makanan.
    async surprise(user, { sessionId }) {
      const session = await preferenceSessions.findOwned(user, sessionId)
      if (!session.location) {
        const [foods, profile] = await Promise.all([findAllFoods(pool), findProfile(pool, user.id)])
        const at = now()
        const scored = foods.map((food) => ({ ...food, tags: foodTags(food), fit: profileScore(foodTags(food), profile, at) }))
        const food = pickWeightedFromTop(scored, (item) => item.fit.value, { n: SURPRISE_TOP_N, random })
        if (!food) throw new HttpError(404, 'Katalog makanan masih kosong.')
        const { fit, ...rest } = food
        return {
          sessionId,
          kind: 'food',
          food: {
            ...rest,
            reason: fit.basis && fit.value >= 0.6 ? 'Dipilih acak dari makanan yang mirip seleramu.' : 'Dipilih acak dari katalog MauMakan.',
          },
          place: null,
          alternatives: [],
        }
      }
      const ranked = await rankAndSave(user, session, NO_PREFERENCES)
      const place = pickWeighted(ranked.slice(0, SURPRISE_TOP_N), (item) => item.score, random)
      return { sessionId, kind: 'place', food: null, place, alternatives: ranked.filter((item) => item !== place) }
    },
  }
}
