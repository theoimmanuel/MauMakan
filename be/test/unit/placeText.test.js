import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPlaceText, cuisineText, isEnriched, mentionsAny, priceText } from '../../src/ai/placeText.js'

test('enriched place: name, kind and area, menu by type, taste, atmosphere, price', () => {
  const text = buildPlaceText({
    name: 'Warung Soto Pak Dhe', category: 'restaurant', address: 'Godean, Sleman', cuisine: 'soto',
    food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'], menu_utama: 'soto ayam, nasi',
    suasana: 'sederhana, tenang', cocok_untuk: 'makan santai', price_min: 12000, price_max: 20000,
  })
  assert.equal(text, 'Warung Soto Pak Dhe. Rumah makan di Godean, Sleman. Masakan: soto berkuah. '
    + 'Makanan berat: soto ayam, nasi. Rasa: gurih, berkuah. Suasana: sederhana, tenang. '
    + 'Cocok untuk makan santai. Harga sekitar Rp 12.000 sampai Rp 20.000.')
})

test('base text from OSM only (no enrichment): nothing is invented', () => {
  assert.equal(buildPlaceText({ name: 'Kopi Klotok', category: 'cafe', cuisine: 'coffee_shop;indonesian' }),
    'Kopi Klotok. Kafe. Masakan: kedai kopi, masakan Indonesia.')
  assert.equal(buildPlaceText({ name: 'Warung X', category: null }), 'Warung X. Tempat makan.')
})

test('local menus (food_places) add dishes and a price range', () => {
  const text = buildPlaceText({ name: 'Bu Ning', category: 'restaurant' }, [{ name: 'Gudeg', price: 15000 }, { name: 'Soto Ayam', price: 12000 }])
  assert.equal(text, 'Bu Ning. Rumah makan. Menu: gudeg, soto ayam. Harga sekitar Rp 12.000 sampai Rp 15.000.')
})

test('cuisine and price helpers', () => {
  assert.equal(cuisineText('ice_cream; bubble_tea'), 'es krim, boba, minuman teh susu')
  assert.equal(cuisineText('masakan_banjar'), 'masakan banjar')
  assert.equal(cuisineText(null), '')
  assert.equal(priceText(10000, null), 'Harga mulai Rp 10.000')
  assert.equal(priceText(null, null), null)
})

test('enriched vs base, and exclusion matching on whole words', () => {
  assert.equal(isEnriched({ food_types: [], mood_tags: [] }), false)
  assert.equal(isEnriched({ food_types: [], mood_tags: ['pedas'] }), true)
  assert.equal(isEnriched({}, [{ name: 'Bakso' }]), true)
  assert.equal(mentionsAny({ name: 'Mie Pedas Gila' }, ['pedas']), true)
  assert.equal(mentionsAny({ name: 'Mie Pedasan' }, ['pedas']), false)
  assert.equal(mentionsAny({ name: 'Soto', mood_tags: ['pedas'] }, ['pedas']), true)
  assert.equal(mentionsAny({ name: 'Soto' }, ['pedas'], [{ name: 'Seblak', mood_tags: ['pedas'] }]), true)
  assert.equal(mentionsAny({ name: 'Soto' }, []), false)
})
