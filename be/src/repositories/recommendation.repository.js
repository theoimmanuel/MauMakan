// Hasil rekomendasi per sesi preferensi (tabel recommendation_items), merujuk places.id.
import { PLACE_COLUMNS } from './place.repository.js'

const ITEM_COLUMNS = `ri.id AS item_id, ri.session_id, ri.rank, ri.role, ri.score::float AS score, ri.score_breakdown,
  ri.action, ri.shown_at, ${PLACE_COLUMNS}`

// Mengunci baris sesi agar dua permintaan untuk sesi yang sama tidak menulis hasil bersamaan.
export async function lockSession(db, sessionId) {
  await db.query('SELECT id FROM sessions WHERE id = $1 FOR UPDATE', [sessionId])
}

// items: [{ placeId, rank, role, score, scoreBreakdown, shown }] — satu query.
// Mengembalikan Map place_id → item id.
export async function insertItems(db, sessionId, items) {
  if (!items.length) return new Map()
  const { rows } = await db.query(
    `INSERT INTO recommendation_items (session_id, place_id, rank, role, score, score_breakdown, shown_at)
     SELECT $1, p, r, ro, s, b, CASE WHEN sh THEN NOW() END
     FROM unnest($2::uuid[], $3::smallint[], $4::varchar[], $5::numeric[], $6::jsonb[], $7::boolean[]) AS u(p, r, ro, s, b, sh)
     RETURNING id, place_id`,
    [
      sessionId,
      items.map((item) => item.placeId),
      items.map((item) => item.rank),
      items.map((item) => item.role),
      items.map((item) => item.score),
      items.map((item) => JSON.stringify(item.scoreBreakdown)),
      items.map((item) => Boolean(item.shown)),
    ],
  )
  return new Map(rows.map((row) => [row.place_id, row.id]))
}

// Item sesi beserta data tempat, urut rank. roles: batasi peran (mis. ['top', 'alt']).
export async function findItems(db, sessionId, { roles = null, shownOnly = false } = {}) {
  const { rows } = await db.query(
    `SELECT ${ITEM_COLUMNS}
     FROM recommendation_items ri JOIN places p ON p.id = ri.place_id
     WHERE ri.session_id = $1 AND ($2::text[] IS NULL OR ri.role = ANY($2)) AND (NOT $3 OR ri.shown_at IS NOT NULL)
     ORDER BY ri.rank`,
    [sessionId, roles, shownOnly],
  )
  return rows
}

// "more": tandai `limit` item top/alt berikutnya yang belum dikirim, lalu kembalikan (urut rank).
// Tanpa menghitung ulang skor. SKIP LOCKED: dua permintaan bersamaan tidak mendapat item yang sama.
export async function takeUnshownItems(db, sessionId, limit) {
  const { rows } = await db.query(
    `WITH next AS (
       SELECT id FROM recommendation_items
       WHERE session_id = $1 AND shown_at IS NULL AND role IN ('top', 'alt')
       ORDER BY rank LIMIT $2 FOR UPDATE SKIP LOCKED
     )
     UPDATE recommendation_items ri SET shown_at = NOW() FROM next WHERE ri.id = next.id RETURNING ri.id`,
    [sessionId, limit],
  )
  if (!rows.length) return []
  const { rows: items } = await db.query(
    `SELECT ${ITEM_COLUMNS} FROM recommendation_items ri JOIN places p ON p.id = ri.place_id
     WHERE ri.id = ANY($1::uuid[]) ORDER BY ri.rank`,
    [rows.map((row) => row.id)],
  )
  return items
}

export async function countUnshownItems(db, sessionId) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS count FROM recommendation_items
     WHERE session_id = $1 AND shown_at IS NULL AND role IN ('top', 'alt')`,
    [sessionId],
  )
  return rows[0].count
}

// Untuk Surprise Me berulang di sesi yang sama: tempat yang sudah keluar dan rank berikutnya.
export async function sessionPlaces(db, sessionId) {
  const { rows } = await db.query(
    'SELECT place_id, rank FROM recommendation_items WHERE session_id = $1',
    [sessionId],
  )
  return { placeIds: rows.map((row) => row.place_id), nextRank: rows.reduce((max, row) => Math.max(max, row.rank), 0) + 1 }
}

// Item milik user (lewat sesi), untuk Like/Skip dan pilihan akhir. null bila tidak ada atau milik orang lain.
export async function findItemForUser(db, itemId, userId) {
  const { rows } = await db.query(
    `SELECT ri.id, ri.session_id, ri.place_id, ri.action
     FROM recommendation_items ri JOIN sessions s ON s.id = ri.session_id
     WHERE ri.id = $1 AND s.user_id = $2`,
    [itemId, userId],
  )
  return rows[0] ?? null
}

export async function setItemAction(db, itemId, action) {
  await db.query('UPDATE recommendation_items SET action = $2 WHERE id = $1', [itemId, action])
}

// Metrik (M7): persentase Like pada 5 rekomendasi teratas (role top). userId/since opsional (null = semua).
export async function top5LikeMetrics(db, { userId = null, since = null } = {}) {
  const { rows } = await db.query(
    `SELECT count(DISTINCT ri.session_id)::int AS sessions,
            count(*)::int AS top5_items,
            count(*) FILTER (WHERE ri.action IS NOT NULL)::int AS top5_with_feedback,
            count(*) FILTER (WHERE ri.action = 'like')::int AS top5_likes,
            round(100.0 * count(*) FILTER (WHERE ri.action = 'like')
                  / NULLIF(count(*) FILTER (WHERE ri.action IS NOT NULL), 0), 1)::float AS like_rate_percent,
            round(100.0 * count(*) FILTER (WHERE ri.action = 'like') / NULLIF(count(*), 0), 1)::float AS like_rate_of_shown_percent
     FROM recommendation_items ri JOIN sessions s ON s.id = ri.session_id
     WHERE ri.role = 'top' AND ($1::uuid IS NULL OR s.user_id = $1) AND ($2::timestamptz IS NULL OR ri.created_at >= $2)`,
    [userId, since],
  )
  return rows[0]
}
