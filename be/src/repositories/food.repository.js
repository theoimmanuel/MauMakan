// Menu lokal (foods + food_places) untuk banyak tempat dalam satu query.
// Mengembalikan Map place_id → [{ id, name, category, mood_tag, price, price_min, price_max }].
// price = harga di tempat itu (food_places.price); price_min/max = kisaran umum makanan (foods).
export async function findMenusByPlaceIds(db, placeIds) {
  const menus = new Map(placeIds.map((id) => [id, []]))
  if (!placeIds.length) return menus
  const { rows } = await db.query(
    `SELECT fp.place_id, f.id, f.name, f.category, f.mood_tag, fp.price, f.price_min, f.price_max
     FROM food_places fp JOIN foods f ON f.id = fp.food_id
     WHERE fp.place_id = ANY($1::uuid[])
     ORDER BY fp.place_id, f.name, f.id`,
    [placeIds],
  )
  for (const { place_id: placeId, ...food } of rows) menus.get(placeId).push(food)
  return menus
}

// Katalog makanan untuk Surprise Me tanpa lokasi.
export async function findAllFoods(db) {
  const { rows } = await db.query(
    'SELECT id, name, category, mood_tag, price_min, price_max, description FROM foods ORDER BY name, id',
  )
  return rows
}
