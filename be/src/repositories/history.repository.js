import { PLACE_COLUMNS } from './place.repository.js'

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
    `SELECT timeline.action, timeline.session_id, timeline.created_at, ${PLACE_COLUMNS}
     FROM (
       SELECT sw.action, sw.session_id, sw.place_id, sw.created_at
       FROM swipes sw JOIN sessions s ON s.id = sw.session_id
       WHERE s.user_id = $1 AND sw.place_id IS NOT NULL AND ($2::uuid IS NULL OR sw.session_id = $2)
       UNION ALL
       SELECT 'chosen', h.session_id, h.place_id, h.chosen_at
       FROM history h
       WHERE h.user_id = $1 AND h.place_id IS NOT NULL AND ($2::uuid IS NULL OR h.session_id = $2)
     ) timeline
     JOIN places p ON p.id = timeline.place_id
     ORDER BY timeline.created_at DESC, p.id
     LIMIT $3 OFFSET $4`,
    [userId, sessionId, limit, offset],
  )
  return rows
}
