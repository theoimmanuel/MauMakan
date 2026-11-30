// Hasil rekomendasi per sesi preferensi (tabel recommendation_items).

// Mengunci baris sesi agar dua permintaan untuk sesi yang sama tidak menulis hasil bersamaan.
export async function lockSession(db, sessionId) {
  await db.query('SELECT id FROM sessions WHERE id = $1 FOR UPDATE', [sessionId])
}

export async function countItemsWithAction(db, sessionId) {
  const { rows } = await db.query(
    'SELECT count(*)::int AS count FROM recommendation_items WHERE session_id = $1 AND action IS NOT NULL',
    [sessionId],
  )
  return rows[0].count
}

export async function deleteItems(db, sessionId) {
  await db.query('DELETE FROM recommendation_items WHERE session_id = $1', [sessionId])
}

// items: [{ googlePlaceId, rank, score, scoreBreakdown, reason, tags }] — disimpan dalam satu query.
export async function insertItems(db, sessionId, items) {
  if (!items.length) return
  await db.query(
    `INSERT INTO recommendation_items (session_id, google_place_id, rank, score, score_breakdown, reason, tags)
     SELECT $1, g, r, s, b, re, ARRAY(SELECT jsonb_array_elements_text(t))
     FROM unnest($2::varchar[], $3::smallint[], $4::numeric[], $5::jsonb[], $6::text[], $7::jsonb[]) AS u(g, r, s, b, re, t)`,
    [
      sessionId,
      items.map((item) => item.googlePlaceId),
      items.map((item) => item.rank),
      items.map((item) => item.score),
      items.map((item) => JSON.stringify(item.scoreBreakdown)),
      items.map((item) => item.reason),
      items.map((item) => JSON.stringify(item.tags ?? [])),
    ],
  )
}

export async function findItemsBySession(db, sessionId) {
  const { rows } = await db.query(
    `SELECT google_place_id, rank, score::float AS score, score_breakdown, reason, action, created_at
     FROM recommendation_items WHERE session_id = $1 ORDER BY rank`,
    [sessionId],
  )
  return rows
}

// Item rekomendasi pada sesi tertentu, beserta id lokal tempatnya.
export async function findItem(db, sessionId, googlePlaceId) {
  const { rows } = await db.query(
    `SELECT ri.id, ri.action, ri.tags, p.id AS place_id
     FROM recommendation_items ri JOIN places p ON p.google_place_id = ri.google_place_id
     WHERE ri.session_id = $1 AND ri.google_place_id = $2`,
    [sessionId, googlePlaceId],
  )
  return rows[0] ?? null
}

export async function setItemAction(db, itemId, action) {
  await db.query('UPDATE recommendation_items SET action = $2 WHERE id = $1', [itemId, action])
}

// Kandidat "Bukan ini": item sesi yang belum diberi feedback, urut rank.
export async function findOpenItems(db, sessionId, { excludeGooglePlaceId, limit }) {
  const { rows } = await db.query(
    `SELECT google_place_id, rank, score::float AS score, score_breakdown, reason, tags
     FROM recommendation_items
     WHERE session_id = $1 AND action IS NULL AND google_place_id <> $2
     ORDER BY rank LIMIT $3`,
    [sessionId, excludeGooglePlaceId, limit],
  )
  return rows
}

export async function countOpenItems(db, sessionId) {
  const { rows } = await db.query(
    'SELECT count(*)::int AS count FROM recommendation_items WHERE session_id = $1 AND action IS NULL',
    [sessionId],
  )
  return rows[0].count
}

// Metrik: persentase Like pada 5 rekomendasi teratas. userId/since opsional (null = semua).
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
     WHERE ri.rank <= 5 AND ($1::uuid IS NULL OR s.user_id = $1) AND ($2::timestamptz IS NULL OR ri.created_at >= $2)`,
    [userId, since],
  )
  return rows[0]
}
