import { cn } from '@/utils/cn'

/** Stempel COCOK!/SKIP di kartu yang sedang digeser. */
export function SwipeStamp({ className, opacity, children }) {
  return (
    <span
      aria-hidden="true"
      style={{ opacity }}
      className={cn(
        'pointer-events-none absolute top-[22px] rounded-[12px] border-[3.5px] bg-white/90 px-3.5 py-1.5 font-display text-2xl font-bold lg:top-6 lg:border-4 lg:px-4 lg:text-[28px]',
        className,
      )}
    >
      {children}
    </span>
  )
}
