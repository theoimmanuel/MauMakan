import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashPassword, verifyPassword, tokenHash } from '../../src/services/auth.service.js'

test('passwords are hashed with scrypt and a random 16-byte salt', async () => {
  const first = await hashPassword('aman-rahasia-123')
  const second = await hashPassword('aman-rahasia-123')
  assert.match(first, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/)
  assert.notEqual(first.split('$')[1], second.split('$')[1], 'salt berbeda tiap hash')
  assert.notEqual(first, second)
  assert.ok(!first.includes('aman-rahasia-123'))
})

test('verifyPassword accepts only the original password', async () => {
  const encoded = await hashPassword('aman-rahasia-123')
  assert.equal(await verifyPassword('aman-rahasia-123', encoded), true)
  assert.equal(await verifyPassword('aman-rahasia-124', encoded), false)
  assert.equal(await verifyPassword(' aman-rahasia-123', encoded), false, 'password tidak di-trim')
})

test('verifyPassword rejects malformed or foreign hashes without throwing', async () => {
  for (const encoded of [undefined, null, '', 'bcrypt$abc$def', `scrypt$xyz$${'0'.repeat(128)}`, `scrypt$${'0'.repeat(32)}$short`]) {
    assert.equal(await verifyPassword('apa-saja-123', encoded), false)
  }
})

test('tokenHash is the SHA-256 hex digest of the token', () => {
  // Vektor uji SHA-256 standar untuk "abc".
  assert.equal(tokenHash('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})
