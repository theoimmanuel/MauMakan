/**
 * Contoh item POST /recommendations (kontrak docs/PENYESUAIAN-FE-BE.md bagian 4), HANYA untuk
 * pengembangan (galeri /komponen). Halaman aplikasi selalu memakai data dari backend.
 */
export const MOCK_ITEMS = [
  {
    item_id: 'mock-seblak',
    role: 'top',
    rank: 1,
    match_percent: 91,
    distance_m: 420,
    maps_url: 'https://www.google.com/maps/search/?api=1&query=-7.7590,110.3800',
    place: {
      id: 'place-seblak',
      name: 'Seblak Mama Rina',
      category: 'restaurant',
      cuisine: 'indonesian',
      address: 'Jl. Kaliurang KM 5, Sleman',
      lat: -7.759,
      lng: 110.38,
      food_types: ['makanan_berat'],
      mood_tags: ['pedas', 'berkuah'],
      price_min: 10000,
      price_max: 22000,
    },
    menu: [{ food_id: 'f-seblak', name: 'Seblak', price: 15000 }],
  },
  {
    item_id: 'mock-kopi',
    role: 'top',
    rank: 2,
    match_percent: 74,
    distance_m: 1850,
    maps_url: 'https://www.google.com/maps/search/?api=1&query=-7.6640,110.4180',
    place: {
      id: 'place-kopi',
      name: 'Kopi Klotok Pakem',
      category: 'cafe',
      cuisine: 'coffee_shop',
      address: null,
      lat: -7.664,
      lng: 110.418,
      food_types: [],
      mood_tags: [],
      price_min: null,
      price_max: null,
    },
    menu: [],
  },
]
