/**
 * Pilihan preferensi. Satu-satunya tempat opsi ini didefinisikan di frontend.
 * `value` harus sama persis dengan be/src/config/tags.js (dicek be/test/unit/tags.test.js).
 */
export const FOOD_TYPES = [
  { value: 'makanan_berat', label: 'Makanan berat' },
  { value: 'cemilan', label: 'Cemilan' },
  { value: 'minuman', label: 'Minuman' },
  { value: 'dessert', label: 'Dessert' },
]

export const MOODS = [
  { value: 'pedas', label: 'Pedas' },
  { value: 'manis', label: 'Manis' },
  { value: 'gurih', label: 'Gurih' },
  { value: 'berkuah', label: 'Berkuah' },
  { value: 'segar', label: 'Segar' },
  { value: 'crispy', label: 'Crispy' },
]

/**
 * Budget per porsi (Rupiah). Nilai maksimum berarti "Rp 200.000+" (tanpa batas atas).
 * Slider hanya dikirim bila disentuh; selain itu `budget_max: null` agar angka di teks bebas yang dipakai.
 */
export const BUDGET = { min: 10_000, max: 200_000, step: 5_000, default: 50_000 }

/** Radius pencarian (km). Tidak disentuh = `radius_km: null` (backend memakai teks atau bawaan 3 km). */
export const RADIUS_KM = { min: 1, max: 10, step: 1, default: 3 }

export const LOCATION_MAX_LENGTH = 200

/** Teks bebas "Ceritain maunya apa" (`query_text`). */
export const QUERY_TEXT_MAX_LENGTH = 200
export const QUERY_TEXT_PLACEHOLDER = 'Contoh: capek habis kuliah, pengen yang anget-anget, di bawah 25rb'

/** Tipe makanan dan mood tidak dipilih di awal: cukup mood ATAU teks bebas. */
export const DEFAULT_PREFERENCES = {
  budget: BUDGET.default,
  budgetTouched: false,
  foodType: null,
  moods: [],
  queryText: '',
  locationText: '',
  coordinates: null,
  radiusKm: RADIUS_KM.default,
  radiusTouched: false,
}
