import { PLACE_COLUMNS } from './place.repository.js'

// Favorit tempat milik user. Mengembalikan null jika tempat sudah difavoritkan.
export async function insertPlaceFavorite(db, { userId, placeId }) {
  const { rows } = await db.query(
    `INSERT INTO favorites (user_id, place_id) VALUES ($1, $2)
     ON CONFLICT (user_id, place_id) WHERE place_id IS NOT NULL DO NOTHING
     RETURNING created_at`,
    [userId, placeId],
  )
  return rows[0] ?? null
}

export async function deletePlaceFavorite(db, { userId, placeId }) {
  const { rowCount } = await db.query('DELETE FROM favorites WHERE user_id = $1 AND place_id = $2', [userId, placeId])
  return rowCount > 0
}

export async function listPlaceFavorites(db, userId) {
  const { rows } = await db.query(
    `SELECT ${PLACE_COLUMNS}, f.created_at
     FROM favorites f JOIN places p ON p.id = f.place_id
     WHERE f.user_id = $1 ORDER BY f.created_at DESC, p.id`,
    [userId],
  )
  return rows
}
