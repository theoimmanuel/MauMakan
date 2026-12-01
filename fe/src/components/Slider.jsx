import { cn } from '@/utils/cn'

/**
 * Slider rentang dengan pegangan kunyit (gaya di `.slider`, index.css)
 * dan label batas bawah-atas. Prop lain diteruskan ke <input type="range">.
 */
export function Slider({ minLabel, maxLabel, className, ...props }) {
  return (
    <div className={className}>
      <input type="range" className="slider" {...props} />
      {(minLabel || maxLabel) && (
        <div
          aria-hidden="true"
          className={cn('flex justify-between text-[11px] font-semibold text-kopi-soft lg:text-[13px]')}
        >
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  )
}
