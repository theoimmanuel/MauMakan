import { cn } from '@/utils/cn'

const variants = {
  mood: 'border-sambal bg-sambal-lt text-sambal-dk',
  type: 'border-daun bg-daun-lt text-daun-dk',
  accent: 'border-kopi bg-kunyit text-kopi',
  neutral: 'border-kopi-soft bg-krim text-kopi-soft',
}

/** Label kecil: `mood` (oranye), `type` (hijau), `accent` (kunyit), atau `neutral` (abu krim). */
export function Tag({ variant = 'mood', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pill border-[1.5px] px-2.5 py-[3px] text-[11px] font-bold lg:px-[11px] lg:text-xs',
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
