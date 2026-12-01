import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import { createRateLimiter } from '../../src/middlewares/rateLimit.middleware.js'

const from = (remoteAddress) => ({ socket: { remoteAddress } })
afterEach(() => mock.timers.reset())

test('allows `limit` requests per IP per minute, then 429 with Retry-After', () => {
  mock.timers.enable({ apis: ['Date'], now: 0 })
  const limiter = createRateLimiter({ limit: 30 })
  for (let i = 0; i < 30; i++) limiter(from('10.0.0.1'))
  mock.timers.tick(20_000)
  assert.throws(() => limiter(from('10.0.0.1')), (error) => {
    assert.equal(error.status, 429)
    assert.equal(error.headers['Retry-After'], '40')
    return true
  })
})

test('counts each IP separately', () => {
  mock.timers.enable({ apis: ['Date'], now: 0 })
  const limiter = createRateLimiter({ limit: 1 })
  limiter(from('10.0.0.1'))
  assert.doesNotThrow(() => limiter(from('10.0.0.2')))
  assert.throws(() => limiter(from('10.0.0.1')), { status: 429 })
})

test('the window resets after one minute', () => {
  mock.timers.enable({ apis: ['Date'], now: 0 })
  const limiter = createRateLimiter({ limit: 1 })
  limiter(from('10.0.0.1'))
  mock.timers.tick(59_999)
  assert.throws(() => limiter(from('10.0.0.1')), { status: 429 })
  mock.timers.tick(1)
  assert.doesNotThrow(() => limiter(from('10.0.0.1')))
})
