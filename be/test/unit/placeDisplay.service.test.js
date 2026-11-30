import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPlaceDisplay, DETAILS_CONCURRENCY } from '../../src/services/placeDisplay.service.js'

const row = (id, name = null, address = null) => ({ google_place_id: id, place_id: `local-${id}`, name, address })

test('fills names from Google once per place and prefers MauMakan\'s own place data', async () => {
  const calls = []
  const describe = createPlaceDisplay({ getPlaceDetails: async (id) => {
    calls.push(id)
    return { name: `Google ${id}`, address: 'Jl. Google', coordinates: { lat: 1, lng: 2 }, googleMapsUri: `https://maps.google.com/?cid=${id}` }
  } })
  const result = await describe([row('a'), row('lokal', 'Warung Lokal', 'Jl. Lokal'), row('a')])
  assert.deepEqual(calls, ['a'], 'tidak memanggil Google untuk tempat yang punya nama lokal atau ID ganda')
  assert.deepEqual(result[0], { id: 'a', placeId: 'local-a', name: 'Google a', address: 'Jl. Google', coordinates: { lat: 1, lng: 2 }, googleMapsUri: 'https://maps.google.com/?cid=a' })
  assert.deepEqual(result[1], { id: 'lokal', placeId: 'local-lokal', name: 'Warung Lokal', address: 'Jl. Lokal', coordinates: null, googleMapsUri: null })
  assert.deepEqual(result[2], result[0])
})

test('a Google failure or unknown place keeps the item with null display fields', async () => {
  const warnings = []
  const describe = createPlaceDisplay({
    getPlaceDetails: async (id) => {
      if (id === 'rusak') throw Object.assign(new Error('secret detail'), { status: 502 })
      return id === 'hilang' ? null : { name: 'OK', address: null, coordinates: null, googleMapsUri: null }
    },
    logger: { warn: (message, fields) => warnings.push([message, fields]) },
  })
  const result = await describe([row('rusak'), row('hilang'), row('ok')])
  assert.deepEqual(result.map((place) => place.name), [null, null, 'OK'])
  assert.deepEqual(warnings, [['Place details unavailable', { status: 502 }]])
})

test(`limits parallel Google calls to ${DETAILS_CONCURRENCY}`, async () => {
  let active = 0
  let peak = 0
  const describe = createPlaceDisplay({ getPlaceDetails: async () => {
    peak = Math.max(peak, ++active)
    await new Promise((resolve) => setTimeout(resolve, 5))
    active--
    return null
  } })
  await describe(Array.from({ length: 12 }, (_, i) => row(`p${i}`)))
  assert.equal(peak, DETAILS_CONCURRENCY)
})
