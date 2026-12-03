import assert from 'node:assert/strict'
import { test } from 'node:test'
import { haversineMeters, isValidCoordinate, EARTH_RADIUS_METERS } from '../../src/utils/geo.js'

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≈ ${expected} ± ${tolerance}`)

test('same point is 0 m and distance is symmetric', () => {
  const tugu = { lat: -7.7829, lng: 110.3671 }
  const prambanan = { lat: -7.752, lng: 110.4915 }
  assert.equal(haversineMeters(tugu, tugu), 0)
  assert.equal(haversineMeters(tugu, prambanan), haversineMeters(prambanan, tugu))
})

test('matches known great-circle distances', () => {
  // 1° bujur di khatulistiwa = 2πR / 360.
  near(haversineMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }), (2 * Math.PI * EARTH_RADIUS_METERS) / 360, 0.001)
  // Titik antipoda = setengah keliling bumi.
  near(haversineMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 180 }), Math.PI * EARTH_RADIUS_METERS, 0.001)
  near(haversineMeters({ lat: 90, lng: 0 }, { lat: -90, lng: 0 }), Math.PI * EARTH_RADIUS_METERS, 0.001)
  // Tugu Yogyakarta → Candi Prambanan ±14,1 km garis lurus.
  near(haversineMeters({ lat: -7.7829, lng: 110.3671 }, { lat: -7.752, lng: 110.4915 }), 14_130, 100)
  // Melintasi garis bujur 180°: jalur terpendek, bukan memutar bumi.
  near(haversineMeters({ lat: 0, lng: 179.9 }, { lat: 0, lng: -179.9 }), 22_239, 1)
})

test('rejects invalid coordinates', () => {
  for (const point of [null, undefined, {}, { lat: '1', lng: 2 }, { lat: 91, lng: 0 }, { lat: 0, lng: -181 }, { lat: NaN, lng: 0 }, { lat: 0, lng: Infinity }]) {
    assert.equal(isValidCoordinate(point), false)
    assert.throws(() => haversineMeters(point, { lat: 0, lng: 0 }), TypeError)
  }
  assert.equal(isValidCoordinate({ lat: -90, lng: 180 }), true)
})

test('bounding box contains every point within the radius and is not much larger', async () => {
  const { boundingBox } = await import('../../src/utils/geo.js')
  const center = { lat: -7.7829, lng: 110.3671 }
  const box = boundingBox(center, 3000)
  for (let angle = 0; angle < 360; angle += 15) {
    const radians = (angle * Math.PI) / 180
    const point = { lat: center.lat + (2990 / 111_195) * Math.cos(radians), lng: center.lng + (2990 / (111_195 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(radians) }
    assert.ok(haversineMeters(center, point) <= 3000)
    assert.ok(point.lat >= box.minLat && point.lat <= box.maxLat && point.lng >= box.minLng && point.lng <= box.maxLng, `sudut ${angle}`)
  }
  assert.ok(box.maxLat - box.minLat < 0.06)
  assert.throws(() => boundingBox({ lat: 100, lng: 0 }, 10), /Koordinat/)
})
