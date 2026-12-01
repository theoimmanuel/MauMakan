import { cn } from '@/utils/cn'

const variants = {
  // Di dalam deck kartu ("Udah semua!")
  plain: '',
  // Halaman daftar kosong: polos di mobile, kotak garis putus-putus di desktop
  placeholder:
    'px-2.5 py-10 lg:rounded-lg lg:border-[3px] lg:border-dashed lg:border-krim-dk lg:bg-white lg:px-5 lg:py-20',
}

/** Keadaan kosong: ikon besar, judul, teks, dan tombol aksi (children). */
export function EmptyState({ icon: Icon, title, description, variant = 'plain', className, children }) {
  return (
    <div className={cn('flex flex-col items-center gap-2.5 text-center', variants[variant], className)}>
      {Icon && <Icon size={72} className="text-daun-dk" aria-hidden="true" />}
      {title && <h2 className="text-2xl">{title}</h2>}
      {description && <p className="max-w-sm text-sm text-kopi-soft lg:text-[15px]">{description}</p>}
      {children && (
        <div className="mt-2 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:justify-center">{children}</div>
      )}
    </div>
  )
}
