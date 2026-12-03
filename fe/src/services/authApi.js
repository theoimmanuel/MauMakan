import { apiRequest, tokenStorage } from './apiClient'

async function startSession(path, body) {
  const data = await apiRequest(path, { method: 'POST', body, auth: false })
  tokenStorage.set(data.token)
  return data.user
}

/** Daftar akun baru. Mengembalikan user dan menyimpan token. */
export function register({ name, email, password }) {
  return startSession('/auth/register', { name, email, password })
}

/** Masuk dengan email dan password. */
export function login({ email, password }) {
  return startSession('/auth/login', { email, password })
}

/** Masuk sebagai guest (tanpa akun). */
export function loginAsGuest() {
  return startSession('/auth/guest', {})
}

/** User dari token tersimpan, atau null bila belum ada token / token ditolak. */
export async function getCurrentUser() {
  if (!tokenStorage.get()) return null
  try {
    const data = await apiRequest('/auth/me')
    return data.user
  } catch (error) {
    if (error.status === 401) return null
    throw error
  }
}

/** Keluar. Token lokal selalu dihapus, walaupun server tidak terjangkau. */
export async function logout() {
  try {
    if (tokenStorage.get()) await apiRequest('/auth/logout', { method: 'POST' })
  } finally {
    tokenStorage.clear()
  }
}
