import { cn } from '@/utils/cn'
import { OsmAttribution } from './OsmAttribution'

/**
 * Daftar tempat (Riwayat, Favorit): baris bertumpuk di mobile, grid tile di desktop.
 * Data tempat berasal dari OpenStreetMap, jadi atribusinya ditampilkan sekali di bawah daftar.
 */
export function PlaceList({ label, children, attribution = true, className }) {
  return (
    <div className={className}>
      <ul
        aria-label={label}
        className="flex flex-col gap-2.5 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] lg:gap-[22px]"
      >
        {children}
      </ul>
      {attribution && <OsmAttribution className="mt-3 text-right lg:mt-4" />}
    </div>
  )
}

/**
 * Satu tempat. `icon` dan `tone` mengisi kotak ikon (kecil di mobile, sampul tile di desktop).
 * `meta` = baris keterangan, `badge` = label (mis. Cocok/Skip), `action` = tombol di pojok (mis. hapus).
 * Nama menjadi tautan rute (`maps_url`, Google Maps dari koordinat) bila `href` ada.
 */
export function PlaceListItem({ icon: Icon, tone, title, href, meta, badge, action, className }) {
  return (
    <li
      className={cn(
        'relative flex items-center gap-3 rounded-md border-[2.5px] border-kopi bg-white p-2.5 shadow-hard-sm',
        'lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-hidden lg:rounded-[22px] lg:border-[3px] lg:p-0 lg:shadow-[5px_5px_0_var(--color-kopi)]',
        'transition-transform duration-150 lg:hover:-translate-x-0.5 lg:hover:-translate-y-[3px] lg:hover:-rotate-[.6deg]',
        'animate-pop motion-reduce:animate-none',
        className,
      )}
    >
      <div
        className={cn(
          'grid size-[52px] shrink-0 place-items-center rounded-[14px] border-2 border-kopi',
          'lg:h-[130px] lg:w-full lg:rounded-none lg:border-0 lg:border-b-[3px]',
          tone,
        )}
      >
        <Icon aria-hidden="true" stroke={1.5} className="size-7 lg:size-16" />
      </div>
      <div className="min-w-0 flex-1 lg:px-4 lg:pt-3.5 lg:pb-4">
        <h2 className="truncate text-base leading-snug lg:mb-1 lg:text-lg">
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit"
            >
              {title}
              <span className="sr-only"> (buka rute di Google Maps)</span>
            </a>
          ) : (
            title
          )}
        </h2>
        {meta && <div className="flex min-w-0 items-center gap-1 text-xs text-kopi-soft lg:text-[13px]">{meta}</div>}
        {badge && <div className="mt-1.5 flex flex-wrap gap-1.5">{badge}</div>}
      </div>
      {action && <div className="shrink-0 lg:absolute lg:top-2.5 lg:right-2.5">{action}</div>}
    </li>
  )
}

/** Kerangka abu-abu selama daftar dimuat. */
export function PlaceListSkeleton({ label = 'Memuat...', count = 6 }) {
  return (
    <div role="status">
      <ul
        aria-hidden="true"
        className="flex flex-col gap-2.5 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] lg:gap-[22px]"
      >
        {Array.from({ length: count }, (_, index) => (
          <li
            key={index}
            className="flex items-center gap-3 rounded-md border-[2.5px] border-krim-dk bg-white p-2.5 lg:flex-col lg:items-stretch lg:gap-0 lg:overflow-hidden lg:rounded-[22px] lg:border-[3px] lg:p-0"
          >
            <div className="size-[52px] shrink-0 animate-pulse rounded-[14px] bg-krim-dk lg:h-[130px] lg:w-full lg:rounded-none" />
            <div className="flex flex-1 flex-col gap-2 lg:px-4 lg:pt-3.5 lg:pb-4">
              <div className="h-4 w-2/3 animate-pulse rounded-pill bg-krim-dk" />
              <div className="h-3 w-1/2 animate-pulse rounded-pill bg-krim" />
            </div>
          </li>
        ))}
      </ul>
      <span className="sr-only">{label}</span>
    </div>
  )
}
