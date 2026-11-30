// Tempat yang akhirnya dipilih. Memilih tempat yang sama di sesi yang sama hanya memperbarui waktunya.
export async function upsertChoice(db, { userId, sessionId, placeId }) {
  const { rows } = await db.query(
    `INSERT INTO history (user_id, session_id, place_id) VALUES ($1, $2, $3)
     ON CONFLICT (session_id, place_id) WHERE session_id IS NOT NULL AND place_id IS NOT NULL
     DO UPDATE SET chosen_at = NOW()
     RETURNING chosen_at`,
    [userId, sessionId, placeId],
  )
  return rows[0]
}

// Linimasa milik user: Like/Skip (swipes lewat sesi miliknya) + pilihan akhir (history), terbaru dulu.
export async function listTimeline(db, { userId, sessionId, limit, offset }) {
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT sw.action, sw.session_id, p.id AS place_id, p.google_place_id, p.name, p.address, sw.created_at
       FROM swipes sw
       JOIN sessions s ON s.id = sw.session_id
       JOIN places p ON p.id = sw.place_id
       WHERE s.user_id = $1 AND ($2::uuid IS NULL OR sw.session_id = $2)
       UNION ALL
       SELECT 'chosen', h.session_id, p.id, p.google_place_id, p.name, p.address, h.chosen_at
       FROM history h
       JOIN places p ON p.id = h.place_id
       WHERE h.user_id = $1 AND ($2::uuid IS NULL OR h.session_id = $2)
     ) timeline
     ORDER BY created_at DESC, google_place_id
     LIMIT $3 OFFSET $4`,
    [userId, sessionId, limit, offset],
  )
  return rows
}
