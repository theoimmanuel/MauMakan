'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/utils/cn'
import { isNavActive, NAV_ITEMS } from './navItems'

/** Navigasi bawah mobile: Home, Riwayat, Favorit, Profil. */
export function BottomNav({ favoriteCount = 0, className }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navigasi utama"
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 flex justify-around border-t-[3px] border-kopi bg-white px-2 pt-2 pb-[calc(14px+env(safe-area-inset-bottom))]',
        className,
      )}
    >
      {NAV_ITEMS.map((item) => {
        const active = isNavActive(item, pathname)
        const Icon = item.icon
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex flex-col items-center gap-0.5 rounded-md px-3 py-1.5 text-[11px] font-bold',
              'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit',
              active ? 'bg-kunyit-lt text-kopi' : 'text-kopi-soft',
            )}
          >
            <Icon
              size={20}
              aria-hidden="true"
              className={cn('transition-transform duration-200', active && '-translate-y-0.5 scale-115 text-sambal')}
            />
            {item.label}
            {item.key === 'favorites' && favoriteCount > 0 && (
              <span className="absolute top-0.5 right-1.5 rounded-pill border-[1.5px] border-kopi bg-sambal px-[5px] text-[10px] text-white">
                {favoriteCount}
                <span className="sr-only"> favorit</span>
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
