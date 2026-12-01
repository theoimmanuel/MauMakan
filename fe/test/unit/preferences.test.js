import { describe, expect, it } from 'vitest'
import { BUDGET, DEFAULT_PREFERENCES, QUERY_TEXT_MAX_LENGTH } from '@/constants/preferences'
import { buildSessionPayload, loadPreferences, validatePreferences } from '@/features/preferences/usePreferences'

const coords = { lat: -7.77, lng: 110.37 }
const prefs = (changes = {}) => ({ ...DEFAULT_PREFERENCES, coordinates: coords, ...changes })

describe('buildSessionPayload (kontrak POST /sessions)', () => {
  it('slider yang tidak disentuh dikirim null', () => {
    const payload = buildSessionPayload(prefs({ moods: ['pedas'], budget: 30_000, radiusKm: 5 }), 'search')
    expect(payload.budget_max).toBeNull()
    expect(payload.radius_km).toBeNull()
  })

  it('slider yang disentuh dikirim nilainya; "Rp 200.000+" dikirim null', () => {
    const touched = prefs({ moods: ['pedas'], budget: 25_000, budgetTouched: true, radiusKm: 4, radiusTouched: true })
    expect(buildSessionPayload(touched, 'search')).toMatchObject({ budget_max: 25_000, radius_km: 4 })
    expect(buildSessionPayload({ ...touched, budget: BUDGET.max }, 'search').budget_max).toBeNull()
  })

  it('memakai kunci kosakata backend, teks bebas di-trim, dan lokasi GPS sebagai lat/lng', () => {
    expect(buildSessionPayload(prefs({ foodType: 'makanan_berat', moods: ['berkuah', 'gurih'], queryText: '  pengen yang anget  ' }), 'search'))
      .toEqual({
        mode: 'search', budget_max: null, food_type: 'makanan_berat', mood: ['berkuah', 'gurih'],
        query_text: 'pengen yang anget', radius_km: null, lat: coords.lat, lng: coords.lng, location_text: null,
      })
  })

  it('lokasi teks dikirim sebagai location_text; teks kosong jadi null', () => {
    const payload = buildSessionPayload(prefs({ coordinates: null, locationText: ' UGM ', queryText: '   ', moods: ['manis'] }), 'search')
    expect(payload).toMatchObject({ lat: null, lng: null, location_text: 'UGM', query_text: null, food_type: null })
  })

  it('Surprise Me hanya mengirim lokasi dan radius (bila disentuh)', () => {
    expect(buildSessionPayload(prefs({ moods: ['pedas'] }), 'surprise'))
      .toEqual({ mode: 'surprise', radius_km: null, lat: coords.lat, lng: coords.lng, location_text: null })
    expect(buildSessionPayload(prefs({ coordinates: null }), 'surprise'))
      .toEqual({ mode: 'surprise', radius_km: null, lat: null, lng: null, location_text: null })
  })
})

describe('validatePreferences', () => {
  it('mood ATAU teks bebas sudah cukup', () => {
    expect(validatePreferences(prefs({ moods: [], queryText: '' }), 'search').moods).toMatch(/mood atau/)
    expect(validatePreferences(prefs({ moods: [], queryText: '   ' }), 'search').moods).toBeDefined()
    expect(validatePreferences(prefs({ moods: ['pedas'] }), 'search')).toEqual({})
    expect(validatePreferences(prefs({ queryText: 'ngopi sambil nugas' }), 'search')).toEqual({})
  })

  it('teks bebas maksimal 200 karakter', () => {
    expect(validatePreferences(prefs({ queryText: 'a'.repeat(QUERY_TEXT_MAX_LENGTH) }), 'search')).toEqual({})
    expect(validatePreferences(prefs({ queryText: 'a'.repeat(QUERY_TEXT_MAX_LENGTH + 1) }), 'search').queryText).toMatch(/200/)
  })

  it('lokasi wajib untuk pencarian, tidak untuk Surprise Me', () => {
    const noLocation = prefs({ coordinates: null, locationText: '', moods: ['pedas'] })
    expect(validatePreferences(noLocation, 'search').location).toBeDefined()
    expect(validatePreferences({ ...noLocation, moods: [] }, 'surprise')).toEqual({})
  })
})

describe('loadPreferences', () => {
  it('status "disentuh" dan teks bebas diingat; nilai rusak diganti bawaan', () => {
    const saved = { budget: 30_000, budgetTouched: true, radiusKm: 99, radiusTouched: true, queryText: 'x'.repeat(250), moods: ['pedas', 'hangat'] }
    const loaded = loadPreferences(() => JSON.stringify(saved))
    expect(loaded).toMatchObject({ budget: 30_000, budgetTouched: true, radiusTouched: false, moods: ['pedas'] })
    expect(loaded.queryText).toHaveLength(QUERY_TEXT_MAX_LENGTH)
    expect(loadPreferences(() => '{rusak')).toEqual(DEFAULT_PREFERENCES)
  })
})
