import { CATEGORY_ICONS, DEFAULT_CARD_ICON, TYPE_STYLES } from '@/constants/places'

/** Ikon kartu (pengganti foto): tipe makanan dulu, lalu kategori OSM, lalu ikon bawaan. */
export function CardIcon({ card, ...props }) {
  const Icon = TYPE_STYLES[card.foodType]?.icon ?? CATEGORY_ICONS[card.category] ?? DEFAULT_CARD_ICON
  return <Icon aria-hidden="true" {...props} />
}
