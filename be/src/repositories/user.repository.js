// db boleh berupa pool atau client transaksi.
const publicColumns = 'id, name, email, is_guest, created_at'

export async function insertAccount(db, { name, email, passwordHash }) {
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${publicColumns}`,
    [name, email, passwordHash],
  )
  return rows[0]
}

export async function insertGuest(db) {
  const { rows } = await db.query(
    `INSERT INTO users (name, is_guest) VALUES ('Guest', TRUE) RETURNING ${publicColumns}`,
  )
  return rows[0]
}

// Mengembalikan user beserta password_hash; jangan kirim hasil ini langsung ke klien.
export async function findAccountByEmail(db, email) {
  const { rows } = await db.query(
    `SELECT ${publicColumns}, password_hash FROM users WHERE lower(email) = $1 AND NOT is_guest`,
    [email],
  )
  return rows[0] ?? null
}
