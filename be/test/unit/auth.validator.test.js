import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateCredentials } from '../../src/validators/auth.validator.js'

const valid = { name: ' Amelia ', email: ' Amelia@Example.COM ', password: '12345678' }

test('normalizes email to trimmed lowercase and trims the name, but not the password', () => {
  assert.deepEqual(validateCredentials({ ...valid, password: ' 1234567 ' }, { register: true }),
    { name: 'Amelia', email: 'amelia@example.com', password: ' 1234567 ' })
})

test('password must be 8–128 characters', () => {
  assert.doesNotThrow(() => validateCredentials({ ...valid, password: 'a'.repeat(8) }))
  assert.doesNotThrow(() => validateCredentials({ ...valid, password: 'a'.repeat(128) }))
  for (const password of ['a'.repeat(7), 'a'.repeat(129), 12345678, undefined]) {
    assert.throws(() => validateCredentials({ ...valid, password }), { status: 400, message: /Password/ })
  }
})

test('email must look like an address and be at most 150 characters', () => {
  assert.doesNotThrow(() => validateCredentials({ ...valid, email: `${'a'.repeat(138)}@example.com` }))
  for (const email of ['amelia', 'a@b', 'a b@example.com', `${'a'.repeat(139)}@example.com`, null]) {
    assert.throws(() => validateCredentials({ ...valid, email }), { status: 400, message: /email/ })
  }
})

test('name is required (1–100 characters) only when registering', () => {
  assert.doesNotThrow(() => validateCredentials({ ...valid, name: undefined }))
  assert.doesNotThrow(() => validateCredentials({ ...valid, name: 'a'.repeat(100) }, { register: true }))
  for (const name of [undefined, '', '   ', 'a'.repeat(101)]) {
    assert.throws(() => validateCredentials({ ...valid, name }, { register: true }), { status: 400, message: /Nama/ })
  }
})
