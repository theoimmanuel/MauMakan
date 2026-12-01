'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  BUDGET, DEFAULT_PREFERENCES, FOOD_TYPES, LOCATION_MAX_LENGTH, MOODS, QUERY_TEXT_MAX_LENGTH, RADIUS_KM,
} from '@/constants/preferences'
import { createSession } from '@/services/sessionApi'

const STORAGE_KEY = 'maumakan.preferences'

const inRange = (value, { min, max }) => Number.isInteger(value) && value >= min && value <= max
const isCoordinates = (value) =>
  value !== null && typeof value === 'object' && Number.isFinite(value.lat) && Number.isFinite(value.lng)

/** Mengambil nilai tersimpan; nilai yang tidak valid diganti bawaan. */
export function loadPreferences(read = () => sessionStorage.getItem(STORAGE_KEY)) {
  let saved = {}
  try {
    saved = JSON.parse(read() ?? '{}') ?? {}
  } catch {
    saved = {}
  }
  const moods = Array.isArray(saved.moods) ? saved.moods.filter((mood) => MOODS.some((item) => item.value === mood)) : null
  return {
    budget: inRange(saved.budget, BUDGET) ? saved.budget : DEFAULT_PREFERENCES.budget,
    budgetTouched: saved.budgetTouched === true && inRange(saved.budget, BUDGET),
    foodType: FOOD_TYPES.some((item) => item.value === saved.foodType) ? saved.foodType : DEFAULT_PREFERENCES.foodType,
    moods: moods ?? DEFAULT_PREFERENCES.moods,
    queryText: typeof saved.queryText === 'string' ? saved.queryText.slice(0, QUERY_TEXT_MAX_LENGTH) : '',
    locationText: typeof saved.locationText === 'string' ? saved.locationText.slice(0, LOCATION_MAX_LENGTH) : '',
    coordinates: isCoordinates(saved.coordinates) ? { lat: saved.coordinates.lat, lng: saved.coordinates.lng } : null,
    radiusKm: inRange(saved.radiusKm, RADIUS_KM) ? saved.radiusKm : DEFAULT_PREFERENCES.radiusKm,
    radiusTouched: saved.radiusTouched === true && inRange(saved.radiusKm, RADIUS_KM),
  }
}

/** Budget yang dikirim: null bila slider belum disentuh atau di "Rp 200.000+". */
export function budgetToSend(preferences) {
  return preferences.budgetTouched && preferences.budget < BUDGET.max ? preferences.budget : null
}

/** Lokasi yang dikirim: koordinat GPS, atau teks (location_text) yang diubah backend menjadi koordinat. */
function locationFields(preferences) {
  if (preferences.coordinates) {
    return { lat: preferences.coordinates.lat, lng: preferences.coordinates.lng, location_text: null }
  }
  return { lat: null, lng: null, location_text: preferences.locationText.trim() || null }
}

/** Isi body POST /sessions dari preferensi di layar (kontrak bagian 4). */
export function buildSessionPayload(preferences, mode) {
  const radius = preferences.radiusTouched ? preferences.radiusKm : null
  if (mode === 'surprise') {
    return { mode, radius_km: radius, ...locationFields(preferences) }
  }
  return {
    mode: 'search',
    budget_max: budgetToSend(preferences),
    food_type: preferences.foodType ?? null,
    mood: preferences.moods,
    query_text: preferences.queryText.trim() || null,
    radius_km: radius,
    ...locationFields(preferences),
  }
}

/**
 * Pesan error per field sebelum dikirim. Mode search: wajib mood ATAU teks bebas, wajib lokasi,
 * teks maksimal 200 karakter. Surprise: tanpa syarat.
 */
export function validatePreferences(preferences, mode) {
  const errors = {}
  if (mode === 'surprise') return errors
  const text = preferences.queryText.trim()
  if (text.length > QUERY_TEXT_MAX_LENGTH) {
    errors.queryText = `Maksimal ${QUERY_TEXT_MAX_LENGTH} karakter ya`
  }
  if (!preferences.moods.length && !text) errors.moods = 'Pilih minimal satu mood atau ceritain maumu dulu'
  if (!preferences.coordinates && !preferences.locationText.trim()) {
    errors.location = 'Isi lokasi atau pakai GPS dulu ya'
  }
  return errors
}

/**
 * State form preferensi. Nilai terakhir diingat di sessionStorage selama tab terbuka.
 * submit(mode) memvalidasi lalu mengirim POST /sessions; mengembalikan session_id atau null.
 */
export function usePreferences() {
  const [preferences, setPreferences] = useState(() => loadPreferences())
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(null)
  const [serverError, setServerError] = useState('')

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
    } catch {
      // Penyimpanan diblokir: preferensi tetap dipakai, hanya tidak diingat.
    }
  }, [preferences])

  const update = useCallback((changes) => {
    setPreferences((current) => ({ ...current, ...changes }))
    setErrors((current) => {
      const next = { ...current }
      if ('moods' in changes || 'queryText' in changes) delete next.moods
      if ('queryText' in changes) delete next.queryText
      if ('locationText' in changes || 'coordinates' in changes) delete next.location
      return next
    })
    setServerError('')
  }, [])

  const toggleMood = useCallback(
    (mood) => {
      const moods = preferences.moods.includes(mood)
        ? preferences.moods.filter((item) => item !== mood)
        : [...preferences.moods, mood]
      update({ moods })
    },
    [preferences.moods, update],
  )

  /** Tipe makanan: pilih satu, klik lagi untuk membatalkan. */
  const toggleFoodType = useCallback(
    (foodType) => update({ foodType: preferences.foodType === foodType ? null : foodType }),
    [preferences.foodType, update],
  )

  const submit = useCallback(
    async (mode) => {
      if (pending) return null
      const nextErrors = validatePreferences(preferences, mode)
      setErrors(nextErrors)
      setServerError('')
      if (Object.keys(nextErrors).length) return null

      setPending(mode)
      try {
        return await createSession(buildSessionPayload(preferences, mode))
      } catch (error) {
        // 422 = lokasi teks tidak ditemukan; 503 = layanan lokasi sibuk. Tampilkan di bawah kolom lokasi.
        if (error.status === 422 || (error.status === 503 && !preferences.coordinates)) setErrors({ location: error.message })
        else setServerError(error.message)
        return null
      } finally {
        setPending(null)
      }
    },
    [pending, preferences],
  )

  return { preferences, update, toggleMood, toggleFoodType, errors, serverError, pending, submit }
}
