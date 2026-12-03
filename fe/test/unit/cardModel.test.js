import { describe, expect, it } from 'vitest'
import { DEFAULT_NICKNAME, nicknameFor } from '@/constants/profile'
import { itemToCard, NO_PRICE, relaxedNotice, resultFromResponse, understoodSummary } from '@/features/recommendation/cardModel'

const item = (changes = {}, place = {}) => ({
  item_id: 'item-1', role: 'top', rank: 1, match_percent: 87, distance_m: 850,
  maps_url: 'https://www.google.com/maps/search/?api=1&query=-7.77,110.37',
  place: {
    id: 'place-1', name: 'Warung Soto Pak Dhe', category: 'restaurant', cuisine: 'soto', address: null, lat: -7.77, lng: 110.37,
    food_types: ['makanan_berat'], mood_tags: ['gurih', 'berkuah'], price_min: 12000, price_max: 20000, ...place,
  },
  menu: [{ food_id: 'f1', name: 'Soto ayam', price: 15000 }],
  ...changes,
})

describe('itemToCard', () => {
  it('kartu dari bentuk item bagian 4: persen dari backend, harga, jarak, tag, menu lokal, maps_url', () => {
    const card = itemToCard(item())
    expect(card).toMatchObject({
      itemId: 'item-1', placeId: 'place-1', title: 'Warung Soto Pak Dhe', score: 87, price: 'Rp 12.000 - 20.000',
      distance: '850 m', moodTags: ['Gurih', 'Berkuah'], typeTags: ['Makanan berat'], foodType: 'makanan_berat',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=-7.77,110.37',
    })
    expect(card.section).toEqual({ label: 'Menu di sini', rows: [{ label: 'Soto ayam', value: 'Rp 15.000' }] })
    expect(JSON.stringify(card)).not.toMatch(/reason|alasan/)
  })

  it('harga null → "Harga belum tercatat"; tanpa menu → alamat', () => {
    const card = itemToCard(item({ menu: [] }, { price_min: null, price_max: null, food_types: [], mood_tags: [] }))
    expect(card.price).toBe(NO_PRICE)
    expect(card.section.label).toBe('Alamat')
    expect(card.section.rows[0].label).toBe('Alamat belum tercatat')
    expect(card.typeTags).toEqual([])
  })

  it('harga menu dipakai bila tempat tidak punya harga; tautan selain https dibuang', () => {
    const card = itemToCard(item({ maps_url: 'javascript:alert(1)' }, { price_min: null, price_max: null }))
    expect(card.price).toBe('Rp 15.000')
    expect(card.mapsUrl).toBeNull()
  })

  it('Surprise Me: match_percent null tidak ditampilkan sebagai persen', () => {
    expect(itemToCard(item({ role: 'surprise', match_percent: null, distance_m: null })).score).toBeNull()
  })
})

describe('resultFromResponse dan keadaan relaxed', () => {
  const response = { session_id: 's', understood: { budget_max: 25000, radius_km: 3, exclude_terms: ['pedas'] }, relaxed: true,
    top: [item()], alternatives: [item({ item_id: 'item-6', role: 'alt', rank: 6 })] }

  it('search: Top 5 jadi deck, alternatif disimpan, relaxed dan understood ikut', () => {
    const result = resultFromResponse(response, 'search')
    expect(result.cards.map((card) => card.itemId)).toEqual(['item-1'])
    expect(result.extra.map((card) => card.itemId)).toEqual(['item-6'])
    expect(result.relaxed).toBe(true)
    expect(relaxedNotice(result.relaxed)).toBe('Radius diperluas biar ada hasil')
    expect(relaxedNotice(resultFromResponse({ ...response, relaxed: false }, 'search').relaxed)).toBeNull()
  })

  it('surprise: satu kartu', () => {
    expect(resultFromResponse({ session_id: 's', item: item({ role: 'surprise' }) }, 'surprise').cards).toHaveLength(1)
  })

  it('ringkasan yang terbaca dari teks', () => {
    expect(understoodSummary(response.understood)).toBe('Budget Rp 25.000 · 3 km · tanpa pedas')
    expect(understoodSummary({ budget_max: null, radius_km: 0.5, exclude_terms: [] })).toBe('0,5 km')
    expect(understoodSummary(null)).toBeNull()
  })
})

describe('nicknameFor (julukan dari mood terbanyak di Like)', () => {
  it('memakai julukan per mood dan bawaan bila kosong', () => {
    expect(nicknameFor('pedas')).toBe('Pecinta pedas level dewa')
    expect(nicknameFor(null)).toBe(DEFAULT_NICKNAME)
    expect(nicknameFor('mood:pedas')).toBe(DEFAULT_NICKNAME)
  })
})
