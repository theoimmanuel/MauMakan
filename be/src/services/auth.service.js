import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { HttpError } from '../utils/httpError.js'
import { transaction } from '../db/transaction.js'
import * as users from '../repositories/user.repository.js'
import * as sessions from '../repositories/session.repository.js'

const deriveKey = promisify(scrypt)
const scryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const SESSION_TTL_HOURS = 24
const UNIQUE_VIOLATION = '23505'
// Kerja hash yang setara untuk email tak dikenal, tanpa menyimpan kredensial asli.
const dummyPasswordHash = `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await deriveKey(password, salt, 64, scryptOptions)
  return `scrypt$${salt}$${hash.toString('hex')}`
}

export async function verifyPassword(password, encoded) {
  const [algorithm, salt, hash] = (encoded ?? '').split('$')
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hash)) {
    return false
  }
  const actual = await deriveKey(password, salt, 64, scryptOptions)
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'))
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex')
}

async function startSession(db, user) {
  const token = randomBytes(32).toString('hex')
  const { expires_at } = await sessions.insertSession(db, {
    userId: user.id, tokenHash: tokenHash(token), ttlHours: SESSION_TTL_HOURS,
  })
  return { user, token, expires_at }
}

export function createAuthService({ pool }) {
  return {
    async register({ name, email, password }) {
      const passwordHash = await hashPassword(password)
      try {
        return await transaction(pool, async (db) => {
          const user = await users.insertAccount(db, { name, email, passwordHash })
          return startSession(db, user)
        })
      } catch (error) {
        if (error.code === UNIQUE_VIOLATION) throw new HttpError(409, 'Email sudah terdaftar.')
        throw error
      }
    },

    async login({ email, password }) {
      const record = await users.findAccountByEmail(pool, email)
      const valid = await verifyPassword(password, record?.password_hash ?? dummyPasswordHash)
      if (!record || !valid) throw new HttpError(401, 'Email atau password salah.')
      const { password_hash: _passwordHash, ...user } = record
      return startSession(pool, user)
    },

    async loginAsGuest() {
      return transaction(pool, async (db) => startSession(db, await users.insertGuest(db)))
    },

    async findUserByToken(token) {
      const user = await sessions.findActiveUserByTokenHash(pool, tokenHash(token))
      if (!user) throw new HttpError(401, 'Sesi telah berakhir. Silakan login kembali.')
      return user
    },

    async logout(token) {
      await sessions.deleteSessionByTokenHash(pool, tokenHash(token))
    },
  }
}
