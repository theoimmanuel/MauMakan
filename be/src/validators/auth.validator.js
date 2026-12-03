import { HttpError } from '../utils/httpError.js'

export function validateCredentials(body, { register = false } = {}) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body.password
  if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Alamat email tidak valid.')
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, 'Password harus terdiri dari 8–128 karakter.')
  }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (register && (!name || name.length > 100)) {
    throw new HttpError(400, 'Nama wajib diisi, maksimal 100 karakter.')
  }
  return { email, password, name }
}
