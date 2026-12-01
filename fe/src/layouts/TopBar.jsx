'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Avatar } from '@/components/Avatar'
import { Logo } from '@/components/Logo'
import { MealTimeBadge } from '@/components/MealTimeBadge'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { isNavActive, NAV_ITEMS } from './navItems'

/** Navigasi desktop: logo, Home/Riwayat/Favorit, waktu makan, dan tombol profil. */
export function TopBar({ userName, favoriteCount = 0, className }) {
  const pathname = usePathname()
  const profileActive = pathname === ROUTES.profile

  return (
    <header
      className={cn(
        'sticky top-0 z-30 items-center gap-7 border-b-[3px] border-kopi bg-white px-10 py-3.5',
        className,
      )}
    >
      <Link href={ROUTES.home} aria-label="Mau makan apa? Beranda" className="rounded-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit">
        <Logo />
      </Link>

      <nav aria-label="Navigasi utama" className="ml-5 flex gap-1.5">
        {NAV_ITEMS.filter((item) => item.key !== 'profile').map((item) => {
          const active = isNavActive(item, pathname)
          const Icon = item.icon
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-1.5 rounded-pill border-[2.5px] px-[18px] py-2.5 text-sm font-bold transition-colors',
                'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit',
                active
                  ? 'border-kopi bg-kunyit text-kopi shadow-hard-sm'
                  : 'border-transparent text-kopi-soft hover:bg-krim hover:text-kopi',
              )}
            >
              <Icon size={18} aria-hidden="true" />
              {item.label}
              {item.key === 'favorites' && favoriteCount > 0 && (
                <span className="rounded-pill border-[1.5px] border-kopi bg-sambal px-[7px] text-[11px] text-white">
                  {favoriteCount}
                  <span className="sr-only"> favorit</span>
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="flex-1" />
      <MealTimeBadge />

      <Link
        href={ROUTES.profile}
        aria-current={profileActive ? 'page' : undefined}
        aria-label={`Profil ${userName}`}
        className={cn(
          'flex items-center gap-2.5 rounded-pill border-[2.5px] border-kopi py-1 pl-1 pr-3.5 text-sm font-bold transition-colors',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit',
          profileActive ? 'bg-kunyit shadow-hard-sm' : 'bg-white hover:bg-krim',
        )}
      >
        <Avatar name={userName} size="sm" />
        <span className="max-w-40 truncate">{userName}</span>
      </Link>
    </header>
  )
}
