// Setiap endpoint di router harus tercantum di docs/openapi.yaml, dan sebaliknya.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { createRouter } from '../../src/routes/index.js'

const yaml = await readFile(new URL('../../docs/openapi.yaml', import.meta.url), 'utf8')

// Parser minimal untuk struktur paths (tanpa dependensi YAML): "  /path:" lalu "    get:".
function documentedOperations(text) {
  const section = text.slice(text.indexOf('\npaths:\n'), text.indexOf('\ncomponents:\n'))
  const operations = []
  let path = null
  for (const line of section.split('\n')) {
    const pathMatch = /^ {2}(\/\S*):\s*$/.exec(line)
    if (pathMatch) path = pathMatch[1]
    const methodMatch = /^ {4}(get|post|put|patch|delete):\s*$/.exec(line)
    if (methodMatch && path) operations.push(`${methodMatch[1].toUpperCase()} ${path}`)
  }
  return operations.sort()
}

test('every router endpoint is documented in OpenAPI and nothing extra is documented', () => {
  const routes = createRouter({ pool: {}, rateLimit: 30 }).routes
    .map(({ method, path }) => `${method} ${path.replace(/:(\w+)/g, '{$1}')}`)
    .sort()
  assert.ok(routes.length >= 16)
  assert.deepEqual(documentedOperations(yaml), routes)
})

test('every referenced component exists', () => {
  const defined = new Set()
  let kind = null
  for (const line of yaml.slice(yaml.indexOf('\ncomponents:\n')).split('\n')) {
    const kindMatch = /^ {2}(\w+):\s*$/.exec(line)
    if (kindMatch) kind = kindMatch[1]
    const nameMatch = /^ {4}(\w+):/.exec(line)
    if (nameMatch && kind) defined.add(`${kind}/${nameMatch[1]}`)
  }
  const referenced = [...yaml.matchAll(/\$ref: '#\/components\/(\w+\/\w+)'/g)].map((match) => match[1])
  assert.ok(referenced.length > 20)
  for (const ref of new Set(referenced)) assert.ok(defined.has(ref), `$ref ${ref} tidak didefinisikan`)
})

test('authenticated endpoints declare bearer security', () => {
  const publicOperations = new Set(['GET /health', 'POST /auth/register', 'POST /auth/login', 'POST /auth/guest'])
  const section = yaml.slice(yaml.indexOf('\npaths:\n'), yaml.indexOf('\ncomponents:\n'))
  const blocks = section.split(/\n(?= {2}\/)/).slice(1)
  for (const block of blocks) {
    const path = /^ {2}(\/\S*):/.exec(block)[1]
    for (const operation of block.split(/\n(?= {4}(?:get|post|delete):)/).slice(1)) {
      const key = `${/^ {4}(\w+):/.exec(operation)[1].toUpperCase()} ${path}`
      const secured = /\n {6}security: \[\{ bearerAuth: \[\] \}\]/.test(operation)
      assert.equal(secured, !publicOperations.has(key), key)
    }
  }
})
