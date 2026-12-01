import {
  IconBowlChopsticks,
  IconBuildingStore,
  IconBurger,
  IconCake,
  IconCoffee,
  IconCookie,
  IconToolsKitchen2,
} from '@tabler/icons-react'

/** Ikon dan warna latar kartu per tipe makanan (`place.food_types`). OSM tidak menyediakan foto. */
export const TYPE_STYLES = {
  makanan_berat: { icon: IconBowlChopsticks, tone: 'bg-kunyit' },
  cemilan: { icon: IconCookie, tone: 'bg-kunyit-lt' },
  minuman: { icon: IconCoffee, tone: 'bg-daun-lt' },
  dessert: { icon: IconCake, tone: 'bg-sambal-lt' },
}

/** Ikon dan label per kategori OSM (`place.category` = amenity), untuk tempat tanpa tipe makanan. */
export const CATEGORY_ICONS = {
  restaurant: IconToolsKitchen2,
  cafe: IconCoffee,
  fast_food: IconBurger,
  food_court: IconBuildingStore,
}
export const CATEGORY_LABELS = {
  restaurant: 'Rumah makan',
  cafe: 'Kafe',
  fast_food: 'Cepat saji',
  food_court: 'Pujasera',
}

export const DEFAULT_CARD_ICON = IconToolsKitchen2
/** Warna latar bergantian untuk tempat tanpa tipe yang diketahui. */
export const CARD_TONES = ['bg-kunyit', 'bg-sambal-lt', 'bg-daun-lt', 'bg-kunyit-lt', 'bg-krim-dk']

/** Jumlah kartu per putaran deck (= Top 5, dan per halaman "more"). */
export const DECK_SIZE = 5

/** Atribusi wajib data tempat (ODbL). */
export const OSM_ATTRIBUTION = { label: '© OpenStreetMap contributors', href: 'https://www.openstreetmap.org/copyright' }
