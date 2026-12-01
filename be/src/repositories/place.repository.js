// Katalog tempat makan (OSM + enrichment + embedding). Tanpa aturan bisnis: hanya baca/tulis.
import { boundingBox, haversineMeters } from '../utils/geo.js'

// Kolom yang dikirim ke frontend dan dipakai skor (tanpa embedding).
export const PLACE_COLUMNS = `p.id, p.name, p.category, p.cuisine, p.address, p.latitude, p.longitude,
  p.food_types, p.mood_tags, p.price_min, p.price_max, p.menu_utama, p.suasana, p.cocok_untuk`

/**
 * Kandidat dalam radius: kotak pembatas di SQL (indeks places_coordinates), lalu Haversine di sini.
 * budgetCap: tempat dengan price_min di atasnya dibuang; tempat tanpa harga tetap ikut.
 * embeddingModel: vektor hanya dikembalikan bila dibuat dengan model ini (selain itu null).
 * excludeIds: id tempat yang tidak boleh ikut (mis. sudah keluar di Surprise Me sesi ini).
 * → [{ ...kolom, embedding, distanceMeters }] urut jarak.
 */
export async function findCandidates(db, { lat, lng, radiusKm, budgetCap = null, embeddingModel = null, excludeIds = [] }) {
  const radiusMeters = radiusKm * 1000
  const box = boundingBox({ lat, lng }, radiusMeters)
  const { rows } = await db.query(
    `SELECT ${PLACE_COLUMNS},
            CASE WHEN $6::text IS NOT NULL AND p.embedding_model = $6 THEN p.embedding END AS embedding
     FROM places p
     WHERE p.name IS NOT NULL
       AND p.latitude BETWEEN $1 AND $2 AND p.longitude BETWEEN $3 AND $4
       AND ($5::int IS NULL OR p.price_min IS NULL OR p.price_min <= $5)
       AND NOT (p.id = ANY($7::uuid[]))`,
    [box.minLat, box.maxLat, box.minLng, box.maxLng, budgetCap === null ? null : Math.floor(budgetCap), embeddingModel, excludeIds],
  )
  return rows
    .map((row) => ({ ...row, distanceMeters: haversineMeters({ lat, lng }, { lat: row.latitude, lng: row.longitude }) }))
    .filter((row) => row.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
}

// Tempat "diperkaya": punya data enrichment (CSV) atau menu lokal (food_places).
const ENRICHED = `(cardinality(p.food_types) > 0 OR cardinality(p.mood_tags) > 0 OR p.menu_utama IS NOT NULL
  OR p.suasana IS NOT NULL OR p.cocok_untuk IS NOT NULL OR p.price_min IS NOT NULL
  OR EXISTS (SELECT 1 FROM food_places fp WHERE fp.place_id = p.id))`

// Surprise Me tanpa lokasi: tempat yang sudah diperkaya. Selama belum ada satu pun tempat diperkaya
// (enrichment belum diimpor), semua tempat bernama dipakai.
export async function findSurpriseCatalog(db, { excludeIds = [] } = {}) {
  const { rows: [{ any }] } = await db.query(
    `SELECT EXISTS (SELECT 1 FROM places p WHERE p.name IS NOT NULL AND ${ENRICHED}) AS any`,
  )
  const { rows } = await db.query(
    `SELECT ${PLACE_COLUMNS} FROM places p
     WHERE p.name IS NOT NULL AND p.latitude IS NOT NULL AND NOT (p.id = ANY($1::uuid[]))
       AND (NOT $2 OR ${ENRICHED})`,
    [excludeIds, any],
  )
  return rows
}

export async function findPlaceById(db, id) {
  const { rows } = await db.query(`SELECT ${PLACE_COLUMNS} FROM places p WHERE p.id = $1 AND p.name IS NOT NULL`, [id])
  return rows[0] ?? null
}

// --- Embedding (npm run embed:places) ---

// Tempat yang perlu (di)hitung vektornya: belum punya, atau dari model lain. force = semua.
export async function findPlacesForEmbedding(db, { model, force = false }) {
  const { rows } = await db.query(
    `SELECT ${PLACE_COLUMNS} FROM places p
     WHERE p.name IS NOT NULL AND ($2 OR p.embedding IS NULL OR p.embedding_model IS DISTINCT FROM $1)
     ORDER BY p.id`,
    [model, force],
  )
  return rows
}

// rows: [{ id, text, embedding }] — satu query per batch.
export async function saveEmbeddings(db, model, rows) {
  if (!rows.length) return
  await db.query(
    `UPDATE places p SET description_text = u.text, embedding = ARRAY(SELECT jsonb_array_elements_text(u.vector)::real),
            embedding_model = $1, embedding_updated_at = NOW()
     FROM unnest($2::uuid[], $3::text[], $4::jsonb[]) AS u(id, text, vector)
     WHERE p.id = u.id`,
    [model, rows.map((row) => row.id), rows.map((row) => row.text), rows.map((row) => JSON.stringify(row.embedding))],
  )
}

export async function embeddingSummary(db) {
  const { rows } = await db.query(
    `SELECT count(*) FILTER (WHERE name IS NOT NULL)::int AS places,
            count(*) FILTER (WHERE embedding IS NOT NULL)::int AS embedded,
            count(DISTINCT embedding_model)::int AS models,
            min(cardinality(embedding)) AS min_dim, max(cardinality(embedding)) AS max_dim
     FROM places`,
  )
  return rows[0]
}

// --- Enrichment (npm run seed:enrichment) ---

// rows: [{ external_id, food_types, mood_tags, price_min, price_max, menu_utama, suasana, cocok_untuk }].
// Hanya kolom enrichment yang diubah; kolom OSM tidak disentuh. Embedding lama dihapus agar dihitung ulang.
// Mengembalikan external_id yang ditemukan.
export async function updateEnrichment(db, source, rows) {
  if (!rows.length) return []
  const { rows: updated } = await db.query(
    `UPDATE places p SET
       food_types = ARRAY(SELECT jsonb_array_elements_text(u.food_types)),
       mood_tags = ARRAY(SELECT jsonb_array_elements_text(u.mood_tags)),
       price_min = u.price_min, price_max = u.price_max,
       menu_utama = u.menu_utama, suasana = u.suasana, cocok_untuk = u.cocok_untuk,
       embedding = NULL, embedding_model = NULL, embedding_updated_at = NULL
     FROM unnest($2::text[], $3::jsonb[], $4::jsonb[], $5::int[], $6::int[], $7::text[], $8::text[], $9::text[])
       AS u(external_id, food_types, mood_tags, price_min, price_max, menu_utama, suasana, cocok_untuk)
     WHERE p.source = $1 AND p.external_id = u.external_id
     RETURNING p.external_id`,
    [
      source,
      rows.map((row) => row.external_id),
      rows.map((row) => JSON.stringify(row.food_types)),
      rows.map((row) => JSON.stringify(row.mood_tags)),
      rows.map((row) => row.price_min),
      rows.map((row) => row.price_max),
      rows.map((row) => row.menu_utama),
      rows.map((row) => row.suasana),
      rows.map((row) => row.cocok_untuk),
    ],
  )
  return updated.map((row) => row.external_id)
}
