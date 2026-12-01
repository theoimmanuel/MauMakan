/**
 * Satu-satunya tempat yang memanggil `fetch` ke backend MauMakan.
 * Menambahkan base URL, token, timeout, dan menyeragamkan error menjadi ApiError.
 */
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const TOKEN_KEY = 'maumakan.auth.token'
const DEFAULT_TIMEOUT_MS = 15000

export const NETWORK_ERROR_MESSAGE = 'Tidak dapat terhubung ke server. Silakan coba lagi.'

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'HTTP' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** Token sesi disimpan di sessionStorage (hilang saat tab ditutup). */
export const tokenStorage = {
  get() {
    try {
      return sessionStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token) {
    try {
      sessionStorage.setItem(TOKEN_KEY, token)
    } catch {
      // Penyimpanan diblokir browser: sesi hanya bertahan sampai halaman dimuat ulang.
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      // Abaikan: tidak ada yang perlu dihapus.
    }
  },
}

const unauthorizedListeners = new Set()

/** Dipanggil saat request bertoken ditolak 401 (sesi kedaluwarsa). Mengembalikan fungsi berhenti. */
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

const FALLBACK_MESSAGES = {
  401: 'Sesi telah berakhir. Silakan login kembali.',
  404: 'Data tidak ditemukan.',
  429: 'Terlalu banyak percobaan. Coba lagi sebentar.',
}

async function readJson(response) {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Mengirim request ke backend.
 * @param {string} path mis. '/auth/login'
 * @param {{ method?: string, body?: unknown, auth?: boolean, signal?: AbortSignal, timeoutMs?: number,
 *           includeStatus?: boolean }} options  includeStatus: kembalikan { status, data } (mis. 200 vs 201)
 */
export async function apiRequest(
  path,
  { method = 'GET', body, auth = true, signal, timeoutMs = DEFAULT_TIMEOUT_MS, includeStatus = false } = {},
) {
  const token = auth ? tokenStorage.get() : null
  const timeout = AbortSignal.timeout(timeoutMs)
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    if (timeout.aborted) throw new ApiError('Server terlalu lama merespons. Silakan coba lagi.', { code: 'TIMEOUT' })
    throw new ApiError(NETWORK_ERROR_MESSAGE, { code: 'NETWORK' })
  }

  const data = await readJson(response)
  if (!response.ok) {
    if (response.status === 401 && token) {
      tokenStorage.clear()
      unauthorizedListeners.forEach((listener) => listener())
    }
    const message =
      data?.message || FALLBACK_MESSAGES[response.status] || 'Terjadi kesalahan server. Silakan coba lagi.'
    throw new ApiError(message, { status: response.status })
  }
  return includeStatus ? { status: response.status, data } : data
}
