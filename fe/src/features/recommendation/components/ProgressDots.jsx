import { cn } from '@/utils/cn'

/** Titik progres deck: selesai (kopi), aktif (pil sambal), belum (kosong). */
export function ProgressDots({ total, index, className }) {
  return (
    <div role="img" aria-label={`Kartu ${Math.min(index + 1, total)} dari ${total}`} className={cn('flex gap-1.5', className)}>
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          className={cn(
            'block h-2.5 rounded-full border-[1.5px] border-kopi transition-all duration-200 lg:h-[11px] lg:border-2',
            i < index && 'w-2.5 bg-kopi lg:w-[11px]',
            i === index && 'w-6 rounded-[6px] bg-sambal lg:w-7 lg:rounded-[7px]',
            i > index && 'w-2.5 bg-krim-dk lg:w-[11px] lg:bg-white',
          )}
        />
      ))}
    </div>
  )
}
