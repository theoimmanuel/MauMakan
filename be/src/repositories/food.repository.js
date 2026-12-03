// Menu lokal (foods + food_places) untuk banyak tempat dalam satu query.
// Mengembalikan Map place_id → [{ id, name, food_type, mood_tags, price }].
// price = harga di tempat itu (food_places.price), boleh null.
export async function findMenusByPlaceIds(db, placeIds) {
  const menus = new Map(placeIds.map((id) => [id, []]))
  if (!placeIds.length) return menus
  const { rows } = await db.query(
    `SELECT fp.place_id, f.id, f.name, f.food_type, f.mood_tags, fp.price
     FROM food_places fp JOIN foods f ON f.id = fp.food_id
     WHERE fp.place_id = ANY($1::uuid[])
     ORDER BY fp.place_id, f.name, f.id`,
    [placeIds],
  )
  for (const { place_id: placeId, ...food } of rows) menus.get(placeId).push(food)
  return menus
}
