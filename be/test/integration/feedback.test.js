// M6: Like/Skip memakai item_id; riwayat dan favorit merujuk place_id; statistik Profil (F8).
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createContext, east, TUGU } from './testApp.js'

let context
let api
const places = {}

before(async () => {
  context = await createContext('feedback_test')
  places.soto = await context.insertPlace({ name: 'Soto Pedas', at: east(300), mood_tags: ['pedas', 'berkuah'] })
  places.es = await context.insertPlace({ name: 'Es Buah', at: east(400), mood_tags: ['manis', 'segar'] })
  for (let i = 0; i < 6; i++) places[`w${i}`] = await context.insertPlace({ name: `Warung ${i}`, at: east(500 + i * 50) })
  api = await context.start()
})
after(() => context.close())

// Sesi baru + rekomendasi → item per nama tempat.
async function recommend(token) {
  const session = await api.post('/sessions', { ...TUGU, mood: ['gurih'] }, token)
  const { data } = await api.post('/recommendations', { session_id: session.data.session_id }, token)
  const items = [...data.top, ...data.alternatives]
  return { sessionId: session.data.session_id, item: (name) => items.find((entry) => entry.place.name === name) }
}

test('Like/Skip by item_id is stored in swipes and recommendation_items.action; changing it updates the same row', async () => {
  const { token } = await api.guest()
  const { sessionId, item } = await recommend(token)
  const soto = item('Soto Pedas')
  const like = await api.post('/swipes', { item_id: soto.item_id, action: 'like' }, token)
  assert.equal(like.status, 200)
  assert.deepEqual(Object.keys(like.data.swipe), ['item_id', 'place_id', 'action', 'created_at'])
  assert.equal(like.data.swipe.place_id, places.soto)
  assert.equal((await api.post('/swipes', { item_id: soto.item_id, action: 'skip' }, token)).data.swipe.action, 'skip')
  const swipes = (await context.pool.query('SELECT action FROM swipes WHERE session_id = $1 AND place_id = $2', [sessionId, places.soto])).rows
  assert.deepEqual(swipes, [{ action: 'skip' }])
  const action = (await context.pool.query('SELECT action FROM recommendation_items WHERE id = $1', [soto.item_id])).rows[0].action
  assert.equal(action, 'skip')
})

test('items of another user, unknown items, and bad input are rejected', async () => {
  const owner = await api.guest()
  const other = await api.guest()
  const { item } = await recommend(owner.token)
  const itemId = item('Es Buah').item_id
  assert.equal((await api.post('/swipes', { item_id: itemId, action: 'like' }, other.token)).status, 404)
  assert.equal((await api.post('/swipes', { item_id: '00000000-0000-4000-8000-000000000000', action: 'like' }, owner.token)).status, 404)
  assert.equal((await api.post('/swipes', { item_id: itemId, action: 'love' }, owner.token)).status, 400)
  assert.equal((await api.post('/history', { item_id: itemId }, other.token)).status, 404)
  assert.equal((await api.post('/swipes', { item_id: itemId, action: 'like' })).status, 401)
})

test('history lists likes, skips and the chosen place (newest first) with place data and maps_url', async () => {
  const { token } = await api.guest()
  const { item } = await recommend(token)
  await api.post('/swipes', { item_id: item('Warung 0').item_id, action: 'skip' }, token)
  await api.post('/swipes', { item_id: item('Es Buah').item_id, action: 'like' }, token)
  const chosen = await api.post('/history', { item_id: item('Es Buah').item_id }, token)
  assert.equal(chosen.status, 201)
  assert.equal(chosen.data.history.action, 'chosen')
  await api.post('/history', { item_id: item('Es Buah').item_id }, token) // sama: hanya memperbarui waktu

  const { status, data } = await api.get('/history', token)
  assert.equal(status, 200)
  assert.deepEqual(data.items.map((entry) => [entry.place.name, entry.action]), [['Es Buah', 'chosen'], ['Es Buah', 'like'], ['Warung 0', 'skip']])
  const [first] = data.items
  assert.deepEqual(Object.keys(first), ['place', 'maps_url', 'action', 'session_id', 'created_at'])
  assert.deepEqual(first.place.mood_tags, ['manis', 'segar'])
  assert.match(first.maps_url, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=-7\.78/)
  assert.equal(data.has_more, false)

  const page = await api.get('/history?limit=2&offset=0', token)
  assert.equal(page.data.items.length, 2)
  assert.equal(page.data.has_more, true)
  const other = await api.guest()
  assert.deepEqual((await api.get('/history', other.token)).data, { items: [], has_more: false })
})

test('favorites by place_id: add (idempotent), list, delete (idempotent), owner only', async () => {
  const owner = await api.guest()
  const other = await api.guest()
  const added = await api.post('/favorites', { place_id: places.es }, owner.token)
  assert.equal(added.status, 201)
  assert.equal(added.data.favorite.place.name, 'Es Buah')
  assert.equal((await api.post('/favorites', { place_id: places.es }, owner.token)).status, 200, 'sudah ada')
  assert.equal((await api.post('/favorites', { place_id: '00000000-0000-4000-8000-000000000000' }, owner.token)).status, 404)

  const list = await api.get('/favorites', owner.token)
  assert.deepEqual(list.data.favorites.map((entry) => entry.place.id), [places.es])
  assert.ok(list.data.favorites[0].maps_url)
  assert.deepEqual((await api.get('/favorites', other.token)).data.favorites, [])

  assert.equal((await api.call('DELETE', `/favorites/${places.es}`, other.token)).status, 204, 'milik orang lain: tidak terhapus')
  assert.equal((await api.get('/favorites', owner.token)).data.favorites.length, 1)
  assert.equal((await api.call('DELETE', `/favorites/${places.es}`, owner.token)).status, 204)
  assert.equal((await api.call('DELETE', `/favorites/${places.es}`, owner.token)).status, 204, 'idempoten')
  assert.equal((await api.call('DELETE', '/favorites/bukan-uuid', owner.token)).status, 400)
  assert.deepEqual((await api.get('/favorites', owner.token)).data.favorites, [])
})

test('stats: counts for the caller only, and top_mood from liked places (display only)', async () => {
  const { token } = await api.guest()
  assert.deepEqual((await api.get('/stats', token)).data.stats,
    { liked: 0, skipped: 0, chosen: 0, favorites: 0, top_mood: null })
  const first = await recommend(token)
  const second = await recommend(token)
  await api.post('/swipes', { item_id: first.item('Soto Pedas').item_id, action: 'like' }, token)
  await api.post('/swipes', { item_id: second.item('Soto Pedas').item_id, action: 'like' }, token)
  await api.post('/swipes', { item_id: first.item('Es Buah').item_id, action: 'like' }, token)
  await api.post('/swipes', { item_id: first.item('Warung 1').item_id, action: 'skip' }, token)
  await api.post('/history', { item_id: first.item('Es Buah').item_id }, token)
  await api.post('/favorites', { place_id: places.es }, token)
  assert.deepEqual((await api.get('/stats', token)).data.stats,
    { liked: 3, skipped: 1, chosen: 1, favorites: 1, top_mood: 'berkuah' }, 'berkuah & pedas seri 2×; abjad')
  const other = await api.guest()
  assert.equal((await api.get('/stats', other.token)).data.stats.liked, 0)
})

test('the database keeps feedback consistent', async () => {
  const { token, user } = await api.guest()
  const { sessionId } = await recommend(token)
  await assert.rejects(context.pool.query("INSERT INTO swipes (session_id, place_id, action) VALUES ($1, $2, 'meh')", [sessionId, places.es]), /swipes_action_check/)
  await assert.rejects(context.pool.query("UPDATE recommendation_items SET role = 'lain' WHERE session_id = $1", [sessionId]), /role_check/)
  await assert.rejects(context.pool.query('INSERT INTO favorites (user_id) VALUES ($1)', [user.id]), /favorites_target_check/)
  await assert.rejects(context.pool.query("UPDATE places SET mood_tags = '{hangat}' WHERE id = $1", [places.es]), /places_mood_tags_check/)
  await assert.rejects(context.pool.query('UPDATE places SET price_min = 30000, price_max = 20000 WHERE id = $1', [places.es]), /places_price_range_check/)
})
