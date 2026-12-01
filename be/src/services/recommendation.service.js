// Orkestrasi rekomendasi (A5/A7):
//   sesi → parser (budget/radius/negasi) → kandidat SQL (radius, harga) → embedding kueri → kemiripan
//   → skor berbobot → ranking (Top 5 + alternatif) → simpan 20 item → respons.
// File di src/ai/ hanya fungsi murni; DB lewat repository, model lewat embedder.
import { HttpError } from '../utils/httpError.js'
import { haversineMeters } from '../utils/geo.js'
import { transaction } from '../db/transaction.js'
import { buildQuery } from '../ai/queryParser.js'
import { mentionsAny } from '../ai/placeText.js'
import { cosine, minMaxNormalize } from '../ai/similarity.js'
import { BUDGET_TOLERANCE, effectiveWeights, scorePlace, WEIGHTS } from '../ai/scoring.js'
import { FIRST_ALTERNATIVES, MAX_ITEMS, pickSurprise, rankCandidates, TOP_N } from '../ai/ranking.js'
import { findCandidates, findSurpriseCatalog } from '../repositories/place.repository.js'
import { findMenusByPlaceIds } from '../repositories/food.repository.js'
import * as items from '../repositories/recommendation.repository.js'
import { toItem } from './placeDisplay.service.js'

// Cadangan bila kandidat < 5: radius × 1,5 dan budget + 20%, bertahap maksimal 3 kali.
export const RELAX_STEPS = 3
export const RELAX_RADIUS = 1.5
export const RELAX_BUDGET = 1.2
export const MORE_BATCH = 5
// Surprise Me dengan lokasi tanpa radius pilihan pengguna.
export const SURPRISE_RADIUS_KM = 5

const distanceFrom = (location, place) => (location && Number.isFinite(place.latitude)
  ? haversineMeters(location, { lat: place.latitude, lng: place.longitude }) : null)

export function createRecommendationService({
  pool, preferenceSessions, embedder, logger, random = Math.random, weights = WEIGHTS,
}) {
  // Kandidat + menu lokal, dengan pelonggaran bertahap. relaxed = radius/budget sempat dilonggarkan.
  async function loadCandidates(db, session, query) {
    let radiusKm = query.radiusKm
    let budgetMax = query.budgetMax
    for (let step = 0; ; step += 1) {
      const found = await findCandidates(db, {
        ...session.location,
        radiusKm,
        budgetCap: budgetMax === null ? null : budgetMax * BUDGET_TOLERANCE,
        embeddingModel: embedder.enabled ? embedder.model : null,
      })
      const menus = await findMenusByPlaceIds(db, found.map((place) => place.id))
      const candidates = found
        .map((place) => ({ ...place, menu: menus.get(place.id) }))
        .filter((place) => !mentionsAny(place, query.exclude, place.menu))
      if (candidates.length >= TOP_N || step === RELAX_STEPS) return { candidates, relaxed: step > 0 }
      radiusKm *= RELAX_RADIUS
      if (budgetMax !== null) budgetMax *= RELAX_BUDGET
    }
  }

  // Kemiripan makna kueri ↔ tempat (0..1 setelah min-max), atau null bila embedding tidak tersedia/gagal.
  async function similarities(query, candidates) {
    if (!embedder.enabled || !query.embedText || !candidates.length) return null
    try {
      const vector = await embedder.embedText(query.embedText, { type: 'query' })
      const raw = candidates.map((place) => (place.embedding?.length === vector.length ? cosine(vector, place.embedding) : null))
      return raw.some((value) => value !== null) ? minMaxNormalize(raw) : null
    } catch (error) {
      // Jangan catat teks kueri: hanya jenis error.
      logger?.warn('Embedding kueri gagal; skor tanpa kemiripan makna', { error: error?.name })
      return null
    }
  }

  async function rankAndSave(db, session, query) {
    const { candidates, relaxed } = await loadCandidates(db, session, query)
    const similarity = await similarities(query, candidates)
    const active = effectiveWeights(weights, { similarity: similarity !== null })
    const scored = candidates.map((place, index) => {
      const { score, breakdown } = scorePlace({ ...place, similarity: similarity?.[index] ?? null }, query, active)
      return { ...place, score, breakdown }
    })
    const ranked = rankCandidates(scored, { limit: MAX_ITEMS })
    const ids = await items.insertItems(db, session.id, ranked.map((place) => ({
      placeId: place.id,
      rank: place.rank,
      role: place.role,
      score: place.score,
      scoreBreakdown: { ...place.breakdown, ai: similarity !== null, relaxed },
      shown: place.rank <= TOP_N + FIRST_ALTERNATIVES,
    })))
    const list = ranked.map((place) => toItem({
      itemId: ids.get(place.id), role: place.role, rank: place.rank, score: place.score,
      distanceMeters: place.distanceMeters, place, menu: place.menu,
    }))
    return { list, relaxed }
  }

  // Baris recommendation_items (+ tempat) → item API, dengan menu lokal dan jarak dari lokasi sesi.
  async function describeRows(db, session, rows) {
    const menus = await findMenusByPlaceIds(db, rows.map((row) => row.id))
    return rows.map((row) => toItem({
      itemId: row.item_id, role: row.role, rank: row.rank, score: row.score,
      distanceMeters: distanceFrom(session.location, row), place: row, menu: menus.get(row.id),
    }))
  }

  return {
    /**
     * POST /recommendations → { session_id, understood, relaxed, top, alternatives }.
     * Hasil dihitung sekali per sesi; permintaan ulang (mis. muat ulang halaman) mengembalikan yang tersimpan.
     */
    async recommend(user, { sessionId }) {
      const session = await preferenceSessions.findOwned(user, sessionId)
      if (session.mode === 'surprise') {
        throw new HttpError(422, 'Sesi Surprise Me memakai POST /recommendations/surprise.')
      }
      if (!session.location) throw new HttpError(422, 'Sesi ini tidak punya lokasi. Isi lokasi untuk mencari tempat makan.')
      const query = buildQuery(session)

      return transaction(pool, async (db) => {
        await items.lockSession(db, session.id)
        const saved = await items.findItems(db, session.id, { roles: ['top', 'alt'], shownOnly: true })
        // relaxed ikut disimpan di score_breakdown setiap item.
        const { list, relaxed } = saved.length
          ? { list: await describeRows(db, session, saved), relaxed: Boolean(saved[0].score_breakdown?.relaxed) }
          : await rankAndSave(db, session, query)
        const shown = list.filter((item) => item.rank <= TOP_N + FIRST_ALTERNATIVES)
        return {
          session_id: session.id,
          understood: query.understood,
          relaxed,
          top: shown.filter((item) => item.role === 'top'),
          alternatives: shown.filter((item) => item.role === 'alt'),
        }
      })
    },

    // POST /recommendations/more → { items }: 5 item berikutnya dari daftar tersimpan, tanpa menghitung ulang.
    async more(user, { sessionId }) {
      const session = await preferenceSessions.findOwned(user, sessionId)
      return transaction(pool, async (db) => {
        const rows = await items.takeUnshownItems(db, session.id, MORE_BATCH)
        const list = await describeRows(db, session, rows)
        return { items: list, remaining: await items.countUnshownItems(db, session.id) }
      })
    },

    /**
     * POST /recommendations/surprise → { session_id, item }. Tanpa preferensi dan tanpa embedding.
     * Lokasi dari body (lat/lng) atau dari sesi; tanpa lokasi = acak dari tempat yang sudah diperkaya.
     * Tanpa session_id, sesi surprise baru dibuat agar item bisa di-Like/Skip.
     * Surprise berulang di sesi yang sama tidak mengulang tempat.
     */
    async surprise(user, { sessionId, location }) {
      const session = sessionId
        ? await preferenceSessions.findOwned(user, sessionId)
        : await preferenceSessions.create(user, {
          mode: 'surprise', budgetMax: null, foodType: null, mood: null, queryText: null, radiusKm: null, location,
        })
      const where = location ?? session.location

      return transaction(pool, async (db) => {
        await items.lockSession(db, session.id)
        const { placeIds, nextRank } = await items.sessionPlaces(db, session.id)
        let candidates
        if (where) {
          const radiusKm = session.radius_km ?? SURPRISE_RADIUS_KM
          candidates = await findCandidates(db, { ...where, radiusKm, excludeIds: placeIds })
          if (!candidates.length) {
            candidates = await findCandidates(db, { ...where, radiusKm: radiusKm * RELAX_RADIUS ** RELAX_STEPS, excludeIds: placeIds })
          }
        } else {
          candidates = await findSurpriseCatalog(db, { excludeIds: placeIds })
        }
        const pick = pickSurprise(candidates, random)
        if (!pick) throw new HttpError(404, 'Belum ada tempat makan lain di sekitar lokasi ini.')

        const ids = await items.insertItems(db, session.id, [{
          placeId: pick.id, rank: nextRank, role: 'surprise', score: 0, scoreBreakdown: { surprise: true }, shown: true,
        }])
        const menus = await findMenusByPlaceIds(db, [pick.id])
        return {
          session_id: session.id,
          item: toItem({
            itemId: ids.get(pick.id), role: 'surprise', rank: nextRank, score: null,
            distanceMeters: where ? distanceFrom(where, pick) : null, place: pick, menu: menus.get(pick.id),
          }),
        }
      })
    },
  }
}
