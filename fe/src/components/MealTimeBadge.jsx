'use client'

import { useMealTime } from '@/hooks/useMealTime'
import { cn } from '@/utils/cn'

/** Badge waktu makan otomatis dengan titik berkedip. */
export function MealTimeBadge({ prefix = 'Waktu', className }) {
  const mealTime = useMealTime()
  if (!mealTime) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill border-2 border-daun bg-daun-lt px-3 py-[5px] text-xs font-bold text-daun-dk lg:gap-2 lg:px-3.5 lg:py-1.5 lg:text-[13px]',
        className,
      )}
    >
      <span aria-hidden="true" className="size-2 animate-blink rounded-full bg-daun" />
      {prefix} {mealTime}
    </span>
  )
}
