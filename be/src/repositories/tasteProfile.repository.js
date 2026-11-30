// Profil selera per user (tabel user_taste_profiles).

// Mengembalikan Map tag → { weight, updatedAt }. tags opsional untuk membatasi tag yang dibaca.
export async function findProfile(db, userId, tags = null) {
  const { rows } = await db.query(
    `SELECT tag, weight, updated_at FROM user_taste_profiles
     WHERE user_id = $1 AND ($2::text[] IS NULL OR tag = ANY($2))`,
    [userId, tags],
  )
  return new Map(rows.map((row) => [row.tag, { weight: row.weight, updatedAt: row.updated_at }]))
}

// entries: [{ tag, weight, updatedAt }] — satu query.
export async function upsertWeights(db, userId, entries) {
  if (!entries.length) return
  await db.query(
    `INSERT INTO user_taste_profiles (user_id, tag, weight, updated_at)
     SELECT $1, * FROM unnest($2::varchar[], $3::float8[], $4::timestamptz[])
     ON CONFLICT (user_id, tag) DO UPDATE SET weight = EXCLUDED.weight, updated_at = EXCLUDED.updated_at`,
    [userId, entries.map((e) => e.tag), entries.map((e) => e.weight), entries.map((e) => e.updatedAt)],
  )
}
