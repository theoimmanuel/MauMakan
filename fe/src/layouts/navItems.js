import { IconHistory, IconHome, IconStar, IconUser } from '@tabler/icons-react'
import { ROUTES } from '@/routes/paths'

/** Menu navigasi utama. `paths` menentukan kapan menu dianggap aktif. */
export const NAV_ITEMS = [
  { key: 'home', href: ROUTES.home, label: 'Home', icon: IconHome, paths: [ROUTES.home, ROUTES.result] },
  { key: 'history', href: ROUTES.history, label: 'Riwayat', icon: IconHistory, paths: [ROUTES.history] },
  { key: 'favorites', href: ROUTES.favorites, label: 'Favorit', icon: IconStar, paths: [ROUTES.favorites] },
  { key: 'profile', href: ROUTES.profile, label: 'Profil', icon: IconUser, paths: [ROUTES.profile] },
]

export function isNavActive(item, pathname) {
  return item.paths.includes(pathname)
}
