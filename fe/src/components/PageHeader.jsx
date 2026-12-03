import { cn } from '@/utils/cn'

/** Judul halaman daftar (Riwayat, Favorit, Profil): ikon, judul, dan keterangan. */
export function PageHeader({ icon: Icon, title, description, className }) {
  return (
    <header className={cn('mb-3 lg:mb-6 lg:flex lg:items-end lg:justify-between', className)}>
      <h1 className="mt-1.5 flex items-center gap-2 text-[26px] leading-tight lg:mt-0 lg:gap-3 lg:text-[40px]">
        {Icon && <Icon aria-hidden="true" className="size-7 text-sambal lg:size-10" />}
        {title}
      </h1>
      {description && <p className="text-[13px] text-kopi-soft lg:text-sm">{description}</p>}
    </header>
  )
}
