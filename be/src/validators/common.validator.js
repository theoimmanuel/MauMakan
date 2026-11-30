import { HttpError } from '../utils/httpError.js'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Google Place ID: karakter URL-safe (huruf, angka, - dan _).
export const GOOGLE_PLACE_ID = /^[A-Za-z0-9_-]{1,255}$/

export const isMissing = (value) => value === undefined || value === null

export function requireUuid(value, field) {
  if (typeof value !== 'string' || !UUID.test(value)) throw new HttpError(400, `${field} tidak valid.`)
  return value.toLowerCase()
}

export function requireGooglePlaceId(value, field = 'google_place_id') {
  if (typeof value !== 'string' || !GOOGLE_PLACE_ID.test(value)) throw new HttpError(400, `${field} tidak valid.`)
  return value
}

// Angka bulat dari query string, dengan default dan batas.
export function queryInteger(params, name, { fallback, min, max }) {
  const raw = params.get(name)
  if (raw === null || raw === '') return fallback
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
    throw new HttpError(400, `${name} harus bilangan bulat ${min}–${max}.`)
  }
  return Number(raw)
}
