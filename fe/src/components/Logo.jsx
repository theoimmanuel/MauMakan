import { IconPepper } from '@tabler/icons-react'
import { cn } from '@/utils/cn'

/** Ikon cabai miring dan tulisan "Mau makan apa?". */
export function Logo({ className, iconClassName, textClassName, stacked = false }) {
  return (
    <span className={cn('flex items-center gap-2.5 font-display font-bold', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'grid size-[42px] shrink-0 -rotate-6 place-items-center rounded-[12px] border-[2.5px] border-kopi bg-sambal text-white shadow-hard-sm',
          iconClassName,
        )}
      >
        <IconPepper size={24} />
      </span>
      <span className={cn('text-[22px] leading-none', textClassName)}>
        Mau makan{stacked ? <br /> : ' '}
        <em className="not-italic text-sambal">apa?</em>
      </span>
    </span>
  )
}
