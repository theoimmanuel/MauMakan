import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createNominatimGeocoder, DIY_VIEWBOX, findPopularLocation, MIN_INTERVAL_MS } from '../../src/clients/nominatim.client.js'

const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body })

test('popular points (UGM, UNY, Malioboro, Godean, Bantul) resolve without a network call', async () => {
  const geocode = createNominatimGeocoder({ fetchImpl: () => assert.fail('tidak boleh memanggil Nominatim') })
  for (const text of ['UGM', 'Universitas Gadjah Mada', 'uny', 'Malioboro', 'Godean', 'Bantul', ' Tugu  Jogja. ']) {
    const found = await geocode(text)
    assert.ok(found && found.lat < -7.5 && found.lat > -8.3 && found.lng > 110 && found.lng < 110.9, text)
  }
  assert.equal(findPopularLocation('Jalan Kaliurang km 5'), null)
})

test('Nominatim is called bounded to DIY with an app User-Agent, and results (even misses) are cached', async () => {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(url), agent: init.headers['User-Agent'] })
    return reply(calls.length === 1 ? [{ lat: '-7.75', lon: '110.38', display_name: 'Jalan Kaliurang' }] : [])
  }
  const geocode = createNominatimGeocoder({ fetchImpl, sleep: async () => {} })
  assert.deepEqual(await geocode('Jalan Kaliurang km 5'), { lat: -7.75, lng: 110.38, address: 'Jalan Kaliurang' })
  assert.deepEqual(await geocode('jalan kaliurang KM 5'), { lat: -7.75, lng: 110.38, address: 'Jalan Kaliurang' }, 'dari cache')
  assert.equal(await geocode('Antah Berantah'), null)
  assert.equal(await geocode('antah berantah'), null)
  assert.equal(calls.length, 2)
  const { searchParams } = calls[0].url
  assert.equal(searchParams.get('viewbox'), DIY_VIEWBOX)
  assert.equal(searchParams.get('bounded'), '1')
  assert.equal(searchParams.get('countrycodes'), 'id')
  assert.match(calls[0].agent, /^MauMakan\//)
})

test('at most one request per second, even for concurrent lookups', async () => {
  let clock = 0
  const sleeps = []
  const geocode = createNominatimGeocoder({
    fetchImpl: async () => reply([]),
    now: () => clock,
    sleep: async (ms) => { sleeps.push(ms); clock += ms },
  })
  await Promise.all([geocode('a satu'), geocode('b dua'), geocode('c tiga')])
  assert.deepEqual(sleeps, [MIN_INTERVAL_MS, MIN_INTERVAL_MS])
})

test('Nominatim failures become a friendly 503 and are not cached', async () => {
  let fail = true
  const geocode = createNominatimGeocoder({
    fetchImpl: async () => { if (fail) throw new TypeError('fetch failed'); return reply([{ lat: '-7.8', lon: '110.4' }]) },
    sleep: async () => {},
  })
  await assert.rejects(geocode('Seturan'), (error) => error.status === 503 && /GPS/.test(error.message))
  fail = false
  assert.deepEqual(await geocode('Seturan'), { lat: -7.8, lng: 110.4, address: null })
  const busy = createNominatimGeocoder({ fetchImpl: async () => reply({}, 429), sleep: async () => {} })
  await assert.rejects(busy('Seturan'), (error) => error.status === 503)
})
