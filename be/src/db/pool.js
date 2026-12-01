import pg from 'pg'

// Satu pool PostgreSQL untuk seluruh aplikasi; dibuat sekali di server.js.
export function createPool(connectionString, logger) {
  const pool = new pg.Pool({ connectionString })
  // Hanya kode error: pesan pg bisa memuat detail koneksi.
  pool.on('error', (error) => logger?.error('Database pool error', { error: error.code ?? error.name }))
  return pool
}
