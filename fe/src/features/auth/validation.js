/** Batas field sama dengan validasi backend (be/src/validators/auth.validator.js). */
export const AUTH_LIMITS = { nameMax: 100, emailMax: 150, passwordMin: 8, passwordMax: 128 }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Validasi form masuk/daftar di klien.
 * @param {'login' | 'register'} mode
 * @param {{ name?: string, email?: string, password?: string }} values
 * @returns {Record<string, string>} pesan error per field; objek kosong bila valid
 */
export function validateAuthForm(mode, { name = '', email = '', password = '' }) {
  const errors = {}
  if (mode === 'register') {
    if (!name.trim()) errors.name = 'Nama belum diisi'
    else if (name.trim().length > AUTH_LIMITS.nameMax) errors.name = `Maksimal ${AUTH_LIMITS.nameMax} karakter`
  }

  const trimmedEmail = email.trim()
  if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > AUTH_LIMITS.emailMax) {
    errors.email = 'Isi email yang valid dulu ya'
  }

  if (mode === 'register') {
    if (password.length < AUTH_LIMITS.passwordMin) errors.password = `Minimal ${AUTH_LIMITS.passwordMin} karakter`
    else if (password.length > AUTH_LIMITS.passwordMax) errors.password = `Maksimal ${AUTH_LIMITS.passwordMax} karakter`
  } else if (!password) {
    errors.password = 'Password belum diisi'
  }
  return errors
}
