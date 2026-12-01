// Like/Skip pada tempat. Satu baris per (sesi, tempat); mengubah pilihan memperbarui baris itu.
export async function upsertPlaceSwipe(db, { sessionId, placeId, action }) {
  const { rows } = await db.query(
    `INSERT INTO swipes (session_id, place_id, action) VALUES ($1, $2, $3)
     ON CONFLICT (session_id, place_id) WHERE place_id IS NOT NULL
     DO UPDATE SET action = EXCLUDED.action, created_at = NOW()
     RETURNING action, created_at`,
    [sessionId, placeId, action],
  )
  return rows[0]
}
