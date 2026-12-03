// Daftar tag chip. HARUS sama persis dengan fe/src/constants/preferences.js (dicek test/unit/tags.test.js)
// dan dengan CHECK di migrasi 008. Suasana (santai, nongkrong, ...) bukan chip: masuk lewat teks bebas.
export const FOOD_TYPES = Object.freeze(['makanan_berat', 'cemilan', 'minuman', 'dessert'])
export const MOODS = Object.freeze(['pedas', 'manis', 'gurih', 'berkuah', 'segar', 'crispy'])

// Label Indonesia, dipakai untuk menyusun teks embedding dari chip dan deskripsi tempat.
export const FOOD_TYPE_LABELS = Object.freeze({
  makanan_berat: 'makanan berat',
  cemilan: 'cemilan',
  minuman: 'minuman',
  dessert: 'dessert',
})
