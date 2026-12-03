import { IconHeart, IconLoader2, IconShare, IconStar, IconX } from '@tabler/icons-react'
import { cn } from '@/utils/cn'

const BUTTONS = [
  { key: 'share', label: 'Bagikan', tip: 'Bagikan', icon: IconShare, size: 'size-[52px] bg-white lg:size-[54px]', iconClass: 'size-5 lg:size-[22px]' },
  { key: 'skip', label: 'Skip', tip: 'Skip (←)', icon: IconX, size: 'size-16 bg-white text-sambal', iconClass: 'size-[26px]' },
  { key: 'like', label: 'Cocok', tip: 'Cocok (→)', icon: IconHeart, size: 'size-[76px] bg-daun text-white lg:size-[78px]', iconClass: 'size-8 lg:size-[34px]' },
  { key: 'favorite', label: 'Simpan ke favorit', tip: 'Favorit (F)', icon: IconStar, size: 'size-[52px] bg-kunyit lg:size-[54px]', iconClass: 'size-5 lg:size-[22px]' },
]

/**
 * Tombol bundar di bawah kartu: Bagikan, Skip, Cocok, Favorit.
 * `pending` = aksi yang sedang diproses; semua tombol nonaktif selama itu (tidak bisa ditekan ganda).
 */
export function CardActions({ pending, onAction, unavailable = [], className }) {
  return (
    <div className={cn('flex items-center justify-center gap-[18px]', className)}>
      {BUTTONS.map(({ key, label, tip, icon: Icon, size, iconClass }) => {
        const loading = pending === key || (pending === 'swipe' && (key === 'like' || key === 'skip'))
        const ActionIcon = loading ? IconLoader2 : Icon
        return (
          <button
            key={key}
            type="button"
            aria-label={label}
            disabled={Boolean(pending) || unavailable.includes(key)}
            onClick={() => onAction(key)}
            className={cn(
              'group relative grid shrink-0 place-items-center rounded-full border-[3px] border-kopi shadow-hard transition-[translate,box-shadow,opacity] duration-100 lg:shadow-hard-lg',
              'not-disabled:hover:-translate-y-[3px] not-disabled:hover:shadow-[0_8px_0_var(--color-kopi)] not-disabled:active:translate-y-[5px] not-disabled:active:shadow-none',
              'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit disabled:cursor-not-allowed disabled:opacity-50',
              size,
            )}
          >
            <ActionIcon aria-hidden="true" className={cn(iconClass, loading && 'animate-spin')} />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[calc(100%+10px)] left-1/2 z-10 hidden -translate-x-1/2 rounded-[8px] bg-kopi px-2.5 py-1 font-sans text-xs font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 lg:block"
            >
              {tip}
            </span>
          </button>
        )
      })}
    </div>
  )
}
