import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requireAuth, requireToken } from '../../src/middlewares/auth.middleware.js'

const token = 'ab'.repeat(32)
const withAuth = (authorization) => ({ headers: authorization === undefined ? {} : { authorization } })

test('requireAuth attaches the session user and token to the request', async () => {
  const user = { id: 'u1', name: 'Amelia', email: null, is_guest: true }
  const calls = []
  const request = withAuth(`Bearer ${token}`)
  await requireAuth({ findUserByToken: async (value) => { calls.push(value); return user } })(request)
  assert.deepEqual(calls, [token])
  assert.equal(request.user, user)
  assert.equal(request.token, token)
})

test('malformed Authorization headers get 401 without touching the database', async () => {
  const service = { findUserByToken: () => assert.fail('tidak boleh memanggil service') }
  for (const header of [undefined, '', token, `Basic ${token}`, `Bearer ${token.slice(1)}`,
    `Bearer ${token.toUpperCase()}`, `Bearer ${token} `, `bearer ${token}`]) {
    await assert.rejects(requireAuth(service)(withAuth(header)), { status: 401 })
    assert.throws(() => requireToken()(withAuth(header)), { status: 401 })
  }
})

test('requireAuth propagates the 401 for unknown or expired sessions', async () => {
  const expired = Object.assign(new Error('Sesi telah berakhir.'), { status: 401 })
  const request = withAuth(`Bearer ${token}`)
  await assert.rejects(requireAuth({ findUserByToken: async () => { throw expired } })(request), expired)
  assert.equal(request.user, undefined)
})

test('requireToken only checks the format (logout stays idempotent)', () => {
  const request = withAuth(`Bearer ${token}`)
  requireToken()(request)
  assert.equal(request.token, token)
  assert.equal(request.user, undefined)
})
