// Hanya Google Place ID yang disimpan; konten tampilan Google diambil baru tiap pencarian.

// Upsert banyak Place ID sekaligus. Mengembalikan Map google_place_id → id lokal (UUID).
// googlePlaceIds harus unik (ON CONFLICT tidak boleh menyentuh baris yang sama dua kali).
export async function upsertGooglePlaceIds(db, googlePlaceIds) {
  if (!googlePlaceIds.length) return new Map()
  const { rows } = await db.query(
    `INSERT INTO places (google_place_id) SELECT unnest($1::varchar[])
     ON CONFLICT (google_place_id) DO UPDATE SET google_place_id = EXCLUDED.google_place_id
     RETURNING id, google_place_id`,
    [googlePlaceIds],
  )
  return new Map(rows.map((row) => [row.google_place_id, row.id]))
}

export async function findPlaceByGoogleId(db, googlePlaceId) {
  const { rows } = await db.query(
    'SELECT id, google_place_id, name, address FROM places WHERE google_place_id = $1',
    [googlePlaceId],
  )
  return rows[0] ?? null
}
