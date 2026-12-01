// Ringkasan aktivitas user untuk halaman Profil. Hanya umpan balik tempat (place_id), sama dengan
// yang tampil di GET /history dan GET /favorites.
export async function countActivity(db, userId) {
  const { rows } = await db.query(
    `SELECT
       (SELECT count(*) FROM swipes sw JOIN sessions s ON s.id = sw.session_id
         WHERE s.user_id = $1 AND sw.place_id IS NOT NULL AND sw.action = 'like')::int AS liked,
       (SELECT count(*) FROM swipes sw JOIN sessions s ON s.id = sw.session_id
         WHERE s.user_id = $1 AND sw.place_id IS NOT NULL AND sw.action = 'skip')::int AS skipped,
       (SELECT count(*) FROM history WHERE user_id = $1 AND place_id IS NOT NULL)::int AS chosen,
       (SELECT count(*) FROM favorites WHERE user_id = $1 AND place_id IS NOT NULL)::int AS favorites`,
    [userId],
  )
  return rows[0]
}

// Tag mood terbanyak pada tempat yang di-Like (tag tempat + tag menu lokalnya), untuk julukan Profil.
// Seri dipecah menurut abjad. null bila belum ada Like bertag.
export async function topLikedMood(db, userId) {
  const { rows } = await db.query(
    `SELECT tag, count(*)::int AS count FROM (
       SELECT sw.place_id, unnest(p.mood_tags || COALESCE(
         (SELECT array_agg(DISTINCT m) FROM food_places fp JOIN foods f ON f.id = fp.food_id, unnest(f.mood_tags) m
          WHERE fp.place_id = p.id), '{}')) AS tag
       FROM swipes sw JOIN sessions s ON s.id = sw.session_id JOIN places p ON p.id = sw.place_id
       WHERE s.user_id = $1 AND sw.action = 'like'
     ) liked
     GROUP BY tag ORDER BY count DESC, tag LIMIT 1`,
    [userId],
  )
  return rows[0]?.tag ?? null
}
