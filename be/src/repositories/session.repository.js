// Sesi autentikasi (tabel auth_sessions), bukan sesi preferensi (tabel sessions).
export async function insertSession(db, { userId, tokenHash, ttlHours }) {
  const { rows } = await db.query(
    `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + make_interval(hours => $3)) RETURNING expires_at`,
    [userId, tokenHash, ttlHours],
  )
  return rows[0]
}

export async function findActiveUserByTokenHash(db, tokenHash) {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, u.is_guest, u.created_at
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [tokenHash],
  )
  return rows[0] ?? null
}

export async function deleteSessionByTokenHash(db, tokenHash) {
  await db.query('DELETE FROM auth_sessions WHERE token_hash = $1', [tokenHash])
}
