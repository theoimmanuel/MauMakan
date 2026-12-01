'use client'

import { OsmAttribution } from '@/components/OsmAttribution'
import { useAuth } from '@/context/AuthContext'
import { FavoritesProvider, useFavorites } from '@/context/FavoritesContext'
import { NavProvider, useBottomNavHidden } from '@/context/NavContext'
import { DESKTOP_QUERY } from '@/constants/layout'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { getDisplayName } from '@/utils/user'
import { BottomNav } from './BottomNav'
import { TopBar } from './TopBar'

function Shell({ children }) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const bottomNavHidden = useBottomNavHidden()
  const { user } = useAuth()
  const userName = getDisplayName(user)
  const { count: favoriteCount } = useFavorites()

  // Saat render di server lebar layar belum diketahui (null): kedua navigasi
  // dirender dan CSS responsif memilih salah satunya agar tidak berkedip.
  const unknown = isDesktop === null
  const showTopBar = isDesktop !== false
  const showBottomNav = isDesktop !== true && !bottomNavHidden

  return (
    <div className="flex min-h-dvh flex-col">
      {showTopBar && (
        <TopBar userName={userName} favoriteCount={favoriteCount} className={unknown ? 'hidden lg:flex' : 'flex'} />
      )}
      <main
        id="konten"
        className={cn(
          'flex w-full flex-1 flex-col px-5 pt-2.5 lg:px-10 lg:pt-8 lg:pb-12',
          showBottomNav ? 'pb-28' : 'pb-5',
        )}
      >
        {children}
      </main>
      {showTopBar && (
        <footer className={cn('items-center justify-between border-t-2 border-krim-dk px-10 py-4', unknown ? 'hidden lg:flex' : 'flex')}>
          <span className="text-[11px] font-semibold text-kopi-soft">MauMakan · Senior Project DTETI UGM</span>
          <OsmAttribution />
        </footer>
      )}
      {showBottomNav && <BottomNav favoriteCount={favoriteCount} className={unknown ? 'lg:hidden' : undefined} />}
    </div>
  )
}

/**
 * Kerangka halaman setelah masuk: TopBar + footer (atribusi OpenStreetMap) di desktop (>= 1024 px),
 * BottomNav di mobile, dan data favorit bersama.
 */
export function AppShell({ children }) {
  return (
    <NavProvider>
      <FavoritesProvider>
        <Shell>{children}</Shell>
      </FavoritesProvider>
    </NavProvider>
  )
}
