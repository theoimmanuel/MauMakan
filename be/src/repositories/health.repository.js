export async function ping(db) {
  await db.query('SELECT 1')
}
