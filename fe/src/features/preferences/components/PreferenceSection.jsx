import { cn } from '@/utils/cn'

const desktopTones = {
  white: 'lg:bg-white',
  kunyit: 'lg:bg-kunyit-lt',
  daun: 'lg:bg-daun-lt',
}

/**
 * Kotak satu kelompok preferensi. Mobile: kartu putih bergaris 2,5 px.
 * Desktop: kartu bergaris 3 px dengan bayangan keras, warna latar, dan ikon dekorasi samar.
 */
export function PreferenceSection({ id, icon: Icon, title, hint, deco: Deco, tone = 'white', className, children }) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'relative overflow-hidden rounded-lg border-[2.5px] border-kopi bg-white p-3.5',
        'lg:rounded-xl lg:border-[3px] lg:px-6 lg:py-5 lg:shadow-block',
        desktopTones[tone],
        className,
      )}
    >
      {Deco && (
        <Deco
          aria-hidden="true"
          className="pointer-events-none absolute -right-2.5 -bottom-5 hidden size-[110px] -rotate-12 opacity-[.09] lg:block"
        />
      )}
      <div className="relative">
        <h2 id={id} className="mb-2.5 flex items-baseline justify-between gap-2 text-base lg:mb-3.5 lg:items-center lg:text-[19px]">
          <span className="flex items-center gap-1.5 lg:gap-2">
            <Icon aria-hidden="true" className="size-[18px] text-sambal lg:size-6" />
            {title}
          </span>
          {hint && <small className="font-sans text-[11px] font-medium text-kopi-soft lg:text-[13px]">{hint}</small>}
        </h2>
        {children}
      </div>
    </section>
  )
}
