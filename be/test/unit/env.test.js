import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadConfig } from '../../src/config/env.js'

const valid = { DATABASE_URL: 'postgresql://user:rahasia@localhost:5432/maumakan' }

test('applies defaults for optional variables', () => {
  assert.deepEqual({ ...loadConfig(valid) }, {
    databaseUrl: valid.DATABASE_URL,
    host: '127.0.0.1',
    port: 3000,
    frontendOrigin: 'http://localhost:5173',
    googlePlacesApiKey: '',
    logLevel: 'info',
  })
})

test('reads and trims every supported variable', () => {
  const config = loadConfig({
    ...valid, HOST: '0.0.0.0', PORT: ' 8080 ', FRONTEND_ORIGIN: 'https://maumakan.example',
    GOOGLE_PLACES_API_KEY: ' key ', LOG_LEVEL: 'silent',
  })
  assert.equal(config.port, 8080)
  assert.equal(config.host, '0.0.0.0')
  assert.equal(config.frontendOrigin, 'https://maumakan.example')
  assert.equal(config.googlePlacesApiKey, 'key')
  assert.equal(config.logLevel, 'silent')
  assert.ok(Object.isFrozen(config))
})

test('rejects missing or invalid values and reports all of them at once', () => {
  assert.throws(() => loadConfig({}), /DATABASE_URL wajib/)
  assert.throws(
    () => loadConfig({ DATABASE_URL: 'mysql://localhost/db', PORT: '70000', FRONTEND_ORIGIN: 'http://localhost:5173/', LOG_LEVEL: 'loud' }),
    (error) => {
      for (const name of ['DATABASE_URL', 'PORT', 'FRONTEND_ORIGIN', 'LOG_LEVEL']) assert.match(error.message, new RegExp(name))
      return true
    },
  )
  for (const PORT of ['abc', '0', '3.5', '-1']) assert.throws(() => loadConfig({ ...valid, PORT }), /PORT/)
})

test('never echoes the database connection string', () => {
  const secret = 'postgres-but-not-a-url-with-SECRET'
  assert.throws(() => loadConfig({ DATABASE_URL: secret }), (error) => !error.message.includes('SECRET'))
})
