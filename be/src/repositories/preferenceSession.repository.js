// Tabel sessions = satu kali input preferensi (bukan auth_sessions).
const columns = 'id, user_id, mode, budget_min, budget_max, food_type, mood, query_text, radius_km, location_lat, location_lng, created_at'

export async function insertPreferenceSession(db, {
  userId, mode, budgetMax = null, foodType = null, mood = null, queryText = null, radiusKm = null, lat, lng,
}) {
  const { rows } = await db.query(
    `INSERT INTO sessions (user_id, mode, budget_max, food_type, mood, query_text, radius_km, location_lat, location_lng)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${columns}`,
    [userId, mode, budgetMax, foodType, mood, queryText, radiusKm, lat, lng],
  )
  return rows[0]
}

export async function findPreferenceSessionForUser(db, { id, userId }) {
  const { rows } = await db.query(
    `SELECT ${columns} FROM sessions WHERE id = $1 AND user_id = $2`,
    [id, userId],
  )
  return rows[0] ?? null
}
