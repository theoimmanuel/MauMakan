// A4: regex budget/radius/negasi + gabung chip. Minimal 15 kalimat, termasuk hanya chip dan chip bentrok dengan teks.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildQuery, chipPhrase, DEFAULT_RADIUS_KM, NEAR_RADIUS_KM, parseQueryText } from '../../src/ai/queryParser.js'

const CASES = [
  // [teks, budgetMax, radiusKm, exclude, cleanText]
  ['capek habis kuliah, pengen yang kuah hangat, di bawah 25rb', 25000, null, [], 'capek habis kuliah, pengen yang kuah hangat'],
  ['tempat adem buat ngerjain tugas, jangan pedas', null, null, ['pedas'], 'tempat adem buat ngerjain tugas'],
  ['makan malam 2 km dari sini maks 40 ribu', 40000, 2, [], 'makan malam'],
  ['budget 25k buat nongkrong', 25000, null, [], 'buat nongkrong'],
  ['Rp25.000 nasi goreng', 25000, null, [], 'nasi goreng'],
  ['maks 30rb yang dekat aja', 30000, NEAR_RADIUS_KM, [], ''],
  ['mie ayam 10rb', 10000, null, [], 'mie ayam'],
  ['radius 500 m, gak pake micin', null, 0.5, ['micin'], ''],
  ['nggak mau yang terlalu manis', null, null, ['manis'], ''],
  ['pengen soto tapi jangan pedes banget', null, null, ['pedas'], 'pengen soto tapi'],
  ['soto dekat kampus', null, null, [], 'soto dekat kampus'],
  ['kopi enak 50k terdekat', 50000, NEAR_RADIUS_KM, [], 'kopi enak'],
  ['harga 15.000-20.000 ayam geprek', 20000, null, [], 'ayam geprek'],
  ['es teh 2,5km', null, 2.5, [], 'es teh'],
  ['tanpa santan, Rp 30 ribu, dalam 3 km', 30000, 3, ['santan'], ''],
  ['ayam 3 potong', null, null, [], 'ayam 3 potong'],
  ['yang anget-anget pas hujan', null, null, [], 'yang anget-anget pas hujan'],
]

for (const [text, budgetMax, radiusKm, exclude, cleanText] of CASES) {
  test(`parse: "${text}"`, () => {
    assert.deepEqual(parseQueryText(text), { budgetMax, radiusKm, exclude, cleanText })
  })
}

test('empty and missing text parse to nothing', () => {
  for (const text of ['', '   ', undefined, null]) {
    assert.deepEqual(parseQueryText(text), { budgetMax: null, radiusKm: null, exclude: [], cleanText: '' })
  }
})

test('only chips: text for embedding comes from chips', () => {
  const query = buildQuery({ query_text: null, mood: ['berkuah', 'gurih'], food_type: 'makanan_berat', budget_max: null, radius_km: null })
  assert.equal(query.embedText, 'makanan berat, rasa berkuah dan gurih')
  assert.deepEqual(query.understood, { budget_max: null, radius_km: DEFAULT_RADIUS_KM, exclude_terms: [] })
  assert.equal(chipPhrase({ mood: ['pedas', 'manis', 'segar'] }), 'rasa pedas, manis dan segar')
  assert.equal(chipPhrase({ foodType: 'dessert' }), 'dessert')
})

test('text + chips: clean text first, then chip phrase', () => {
  const query = buildQuery({ query_text: 'capek habis kuliah di bawah 25rb', mood: ['berkuah'], food_type: null, budget_max: null, radius_km: null })
  assert.equal(query.embedText, 'capek habis kuliah, rasa berkuah')
  assert.equal(query.budgetMax, 25000)
})

test('sliders win over numbers in text; untouched sliders (null) let the text decide', () => {
  const touched = buildQuery({ query_text: 'maks 20rb 5 km', mood: [], food_type: null, budget_max: 30000, radius_km: 2 })
  assert.equal(touched.budgetMax, 30000)
  assert.equal(touched.radiusKm, 2)
  const untouched = buildQuery({ query_text: 'maks 20rb 5 km', mood: [], food_type: null, budget_max: null, radius_km: null })
  assert.equal(untouched.budgetMax, 20000)
  assert.equal(untouched.radiusKm, 5)
})

test('a chosen mood chip is never excluded even if the text says "jangan"', () => {
  const query = buildQuery({ query_text: 'jangan pedas, jangan santan', mood: ['pedas'], food_type: null, budget_max: null, radius_km: null })
  assert.deepEqual(query.exclude, ['santan'])
  assert.deepEqual(query.understood.exclude_terms, ['santan'])
})
