// Tabel sessions = satu kali input preferensi (bukan auth_sessions).
const columns = 'id, user_id, budget_min, budget_max, food_type, mood, location_lat, location_lng, created_at'

export async function insertPreferenceSession(db, { userId, budgetMin, budgetMax, foodType, mood, lat, lng }) {
  const { rows } = await db.query(
    `INSERT INTO sessions (user_id, budget_min, budget_max, food_type, mood, location_lat, location_lng)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${columns}`,
    [userId, budgetMin, budgetMax, foodType, mood, lat, lng],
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
