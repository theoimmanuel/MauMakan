import Link from 'next/link'
import { IconBell, IconChevronRight, IconInfoCircle, IconLogout, IconMapPin, IconToolsKitchen2 } from '@tabler/icons-react'
import { Tag } from '@/components/Tag'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/utils/cn'

const itemClass = 'border-b-2 border-dashed border-krim-dk last:border-b-0'
const rowClass =
  'flex w-full items-center justify-between gap-3 px-1 py-3.5 text-left text-sm font-semibold lg:px-[22px] lg:py-[18px] lg:text-[15px]'
const focusClass = 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-kunyit'

function RowLabel({ icon: Icon, danger, children }) {
  return (
    <span className="flex items-center gap-2.5 lg:gap-3">
      <Icon aria-hidden="true" className={cn('size-5 lg:size-[22px]', danger ? 'text-sambal-dk' : 'text-daun-dk')} />
      {children}
    </span>
  )
}

/**
 * Menu Profil. Notifikasi dan Lokasi default belum punya backend: tampil nonaktif dengan "Segera hadir".
 * "Tentang" (atribusi OpenStreetMap) hanya di mobile; desktop memakai footer.
 * Mobile: baris di atas latar krim; desktop: kotak putih bergaris.
 */
export function ProfileMenu({ onLogout, loggingOut, onAbout }) {
  return (
    <nav aria-label="Menu profil" className="mt-3.5 lg:mt-[22px] lg:overflow-hidden lg:rounded-[22px] lg:border-[3px] lg:border-kopi lg:bg-white">
      <ul>
        <li className={itemClass}>
          <Link href={ROUTES.home} className={cn(rowClass, focusClass, 'hover:bg-krim')}>
            <RowLabel icon={IconToolsKitchen2}>Preferensi makanan</RowLabel>
            <IconChevronRight size={20} aria-hidden="true" />
          </Link>
        </li>
        {[
          { label: 'Notifikasi', icon: IconBell },
          { label: 'Lokasi default', icon: IconMapPin },
        ].map((item) => (
          <li key={item.label} className={itemClass}>
            <div className={cn(rowClass, 'text-kopi-soft')} aria-disabled="true">
              <RowLabel icon={item.icon}>{item.label}</RowLabel>
              <Tag variant="neutral">Segera hadir</Tag>
            </div>
          </li>
        ))}
        <li className={cn(itemClass, 'lg:hidden')}>
          <button type="button" onClick={onAbout} className={cn(rowClass, focusClass, 'hover:bg-krim')}>
            <RowLabel icon={IconInfoCircle}>Tentang</RowLabel>
            <IconChevronRight size={20} aria-hidden="true" />
          </button>
        </li>
        <li className={itemClass}>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className={cn(rowClass, focusClass, 'text-sambal-dk hover:bg-krim disabled:opacity-60')}
          >
            <RowLabel icon={IconLogout} danger>
              {loggingOut ? 'Keluar...' : 'Keluar'}
            </RowLabel>
            <IconChevronRight size={20} aria-hidden="true" />
          </button>
        </li>
      </ul>
    </nav>
  )
}
