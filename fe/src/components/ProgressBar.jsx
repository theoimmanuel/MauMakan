import { cn } from '@/utils/cn'

/** Bar progres bermotif garis miring. `value` 0-100. */
export function ProgressBar({ value, label, className }) {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn(
        'h-3.5 w-[220px] max-w-full overflow-hidden rounded-pill border-[2.5px] border-kopi bg-white lg:h-4 lg:w-80',
        className,
      )}
    >
      <div className="h-full bg-stripes-sambal transition-[width] duration-300 ease-out" style={{ width: `${clamped}%` }} />
    </div>
  )
}
