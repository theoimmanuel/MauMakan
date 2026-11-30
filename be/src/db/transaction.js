// Menjalankan action(db) dalam satu transaksi; rollback otomatis jika action melempar error.
export async function transaction(pool, action) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    const result = await action(db)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    db.release()
  }
}
