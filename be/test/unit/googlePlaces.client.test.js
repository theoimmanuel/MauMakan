import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGooglePlacesClient as createPlacesClient, createGooglePlacesGeocoder, createGooglePlaceDetailsClient } from '../../src/clients/googlePlaces.client.js'

test('search uses a server key, restaurant filter and explicit fields; normalizes optional data', async () => {
  const search = createPlacesClient({ apiKey: 'server-secret', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://places.googleapis.com/v1/places:searchText')
    assert.equal(options.headers['X-Goog-Api-Key'], 'server-secret')
    assert.ok(options.headers['X-Goog-FieldMask'].includes('places.attributions'))
    assert.ok(!options.headers['X-Goog-FieldMask'].includes('*'))
    assert.deepEqual(JSON.parse(options.body), {
      textQuery: 'restoran di Sleman', includedType: 'restaurant', strictTypeFiltering: true,
      languageCode: 'id', regionCode: 'ID', pageSize: 20,
    })
    return Response.json({ places: [{ id: 'google-id', displayName: { text: 'Warung' }, rating: 0 }] })
  } })
  const { places } = await search({ location: ' Sleman ' })
  assert.equal(places[0].name, 'Warung')
  assert.equal(places[0].rating, 0)
  assert.equal(places[0].priceLevel, null)
  assert.equal(places[0].address, null)
  assert.deepEqual(places[0].attributions, [])
})

test('validates location before contacting Google and handles missing configuration', async () => {
  const search = createPlacesClient({ apiKey: '', fetchImpl: () => assert.fail('must not call Google') })
  for (const location of [undefined, '', '  ', 123, {}, 'x'.repeat(201)]) {
    await assert.rejects(search({ location }), { status: 400 })
  }
  await assert.rejects(search({ location: 'Sleman' }), { status: 503 })
})

test('empty results are valid', async () => {
  const search = createPlacesClient({ apiKey: 'key', fetchImpl: async () => Response.json({}) })
  assert.deepEqual(await search({ location: 'Sleman' }), { places: [] })
})

for (const status of [400, 403, 429, 500]) {
  test(`Google ${status} is sanitized`, async () => {
    const search = createPlacesClient({ apiKey: 'secret', fetchImpl: async () => new Response('secret provider detail', { status }) })
    await assert.rejects(search({ location: 'Sleman' }), (error) => {
      assert.equal(error.status, status === 429 ? 503 : 502)
      assert.ok(!error.message.includes('secret'))
      return true
    })
  })
}

test('network, timeout and malformed response errors are handled', async () => {
  for (const [fetchImpl, status] of [
    [async () => { throw new TypeError('network') }, 502],
    [async () => { throw new DOMException('timeout', 'TimeoutError') }, 504],
    [async () => new Response('invalid json'), 502],
    [async () => Response.json({ places: {} }), 502],
    [async () => Response.json({ places: [null] }), 502],
  ]) {
    await assert.rejects(createPlacesClient({ apiKey: 'key', fetchImpl })({ location: 'Sleman' }), { status })
  }
})

test('geocode asks Google only for location fields and returns the top result', async () => {
  const geocode = createGooglePlacesGeocoder({ apiKey: 'server-secret', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://places.googleapis.com/v1/places:searchText')
    assert.equal(options.headers['X-Goog-Api-Key'], 'server-secret')
    assert.equal(options.headers['X-Goog-FieldMask'], 'places.location,places.formattedAddress')
    assert.deepEqual(JSON.parse(options.body), { textQuery: 'Sleman, Yogyakarta', pageSize: 1, languageCode: 'id', regionCode: 'ID' })
    return Response.json({ places: [{ location: { latitude: -7.7, longitude: 110.35 }, formattedAddress: 'Sleman' }] })
  } })
  assert.deepEqual(await geocode('Sleman, Yogyakarta'), { lat: -7.7, lng: 110.35, address: 'Sleman' })
})

test('geocode returns null when nothing matches and 502 for unusable coordinates', async () => {
  const respond = (body) => createGooglePlacesGeocoder({ apiKey: 'key', fetchImpl: async () => Response.json(body) })
  assert.equal(await respond({})('tempat-yang-tidak-ada'), null)
  assert.equal(await respond({ places: [] })('tempat-yang-tidak-ada'), null)
  for (const location of [undefined, {}, { latitude: '1', longitude: 2 }, { latitude: 95, longitude: 0 }]) {
    await assert.rejects(respond({ places: [{ location }] })('Sleman'), { status: 502 })
  }
})

test('geocode shares the same configuration and error handling as search', async () => {
  await assert.rejects(createGooglePlacesGeocoder({ apiKey: ' ', fetchImpl: () => assert.fail('must not call Google') })('Sleman'), { status: 503 })
  for (const [fetchImpl, status] of [
    [async () => new Response('secret', { status: 429 }), 503],
    [async () => new Response('secret', { status: 500 }), 502],
    [async () => { throw new DOMException('timeout', 'TimeoutError') }, 504],
  ]) {
    await assert.rejects(createGooglePlacesGeocoder({ apiKey: 'key', fetchImpl })('Sleman'), { status })
  }
})

test('searching near coordinates uses a 5 km location bias and requests place locations', async () => {
  const search = createPlacesClient({ apiKey: 'key', fetchImpl: async (url, options) => {
    assert.ok(options.headers['X-Goog-FieldMask'].split(',').includes('places.location'))
    assert.deepEqual(JSON.parse(options.body), {
      textQuery: 'restoran', includedType: 'restaurant', strictTypeFiltering: true, pageSize: 20,
      languageCode: 'id', regionCode: 'ID',
      locationBias: { circle: { center: { latitude: -7.7829, longitude: 110.3671 }, radius: 5000 } },
    })
    return Response.json({ places: [
      { id: 'a', location: { latitude: -7.78, longitude: 110.37 } },
      { id: 'b' },
      { id: 'c', location: { latitude: 'x', longitude: 1 } },
    ] })
  } })
  const { places } = await search({ near: { lat: -7.7829, lng: 110.3671 } })
  assert.deepEqual(places.map((place) => place.coordinates), [{ lat: -7.78, lng: 110.37 }, null, null])
  assert.ok(!('location' in places[0]), 'koordinat tidak memakai nama field "location"')
})

test('text search also returns coordinates; results are capped at 20', async () => {
  const many = Array.from({ length: 25 }, (_, i) => ({ id: `p${i}`, location: { latitude: 0, longitude: i } }))
  const search = createPlacesClient({ apiKey: 'key', fetchImpl: async () => Response.json({ places: many }) })
  const { places } = await search({ location: 'Sleman' })
  assert.equal(places.length, 20)
  assert.deepEqual(places[3].coordinates, { lat: 0, lng: 3 })
})

test('invalid coordinates are rejected before contacting Google', async () => {
  const search = createPlacesClient({ apiKey: 'key', fetchImpl: () => assert.fail('must not call Google') })
  for (const near of [null, {}, { lat: 91, lng: 0 }, { lat: '1', lng: 2 }]) {
    await assert.rejects(search({ near }), { status: 400 })
  }
})

test('place details requests one place with an explicit field mask; 404 means unknown', async () => {
  const getDetails = createGooglePlaceDetailsClient({ apiKey: 'server-secret', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://places.googleapis.com/v1/places/ChIJ_abc-1?languageCode=id&regionCode=ID')
    assert.equal(options.method, 'GET')
    assert.equal(options.body, undefined)
    assert.equal(options.headers['X-Goog-Api-Key'], 'server-secret')
    assert.equal(options.headers['X-Goog-FieldMask'], 'id,displayName,formattedAddress,location,googleMapsUri')
    return Response.json({ id: 'ChIJ_abc-1', displayName: { text: 'Warung' }, formattedAddress: 'Sleman',
      location: { latitude: -7.7, longitude: 110.3 }, googleMapsUri: 'https://maps.google.com/?cid=1' })
  } })
  assert.deepEqual(await getDetails('ChIJ_abc-1'),
    { name: 'Warung', address: 'Sleman', coordinates: { lat: -7.7, lng: 110.3 }, googleMapsUri: 'https://maps.google.com/?cid=1' })
  const unknown = createGooglePlaceDetailsClient({ apiKey: 'key', fetchImpl: async () => new Response('{}', { status: 404 }) })
  assert.equal(await unknown('ChIJ_hilang'), null)
})

test('place details rejects unsafe ids before calling Google and sanitizes Google errors', async () => {
  const never = createGooglePlaceDetailsClient({ apiKey: 'key', fetchImpl: () => assert.fail('must not call Google') })
  for (const id of ['', '../secret', 'a/b', 'a?b', undefined]) await assert.rejects(never(id), { status: 400 })
  await assert.rejects(createGooglePlaceDetailsClient({ apiKey: '' })('ChIJ'), { status: 503 })
  for (const [status, expected] of [[429, 503], [500, 502], [403, 502]]) {
    const getDetails = createGooglePlaceDetailsClient({ apiKey: 'key', fetchImpl: async () => new Response('secret', { status }) })
    await assert.rejects(getDetails('ChIJ'), (error) => error.status === expected && !error.message.includes('secret'))
  }
})
