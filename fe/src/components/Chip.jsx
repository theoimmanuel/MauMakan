'use client'

import { useState } from 'react'
import { cn } from '@/utils/cn'

const selectedStyles = {
  type: 'border-daun-dk bg-daun text-white',
  mood: 'border-sambal-dk bg-sambal text-white',
}

/**
 * Chip pilihan. Varian `type` (tipe makanan, hijau) dan `mood` (oranye).
 * Bergoyang setiap kali diklik.
 */
export function Chip({ variant = 'type', selected = false, onClick, className, children, ...props }) {
  const [wiggling, setWiggling] = useState(false)

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(event) => {
        setWiggling(true)
        onClick?.(event)
      }}
      onAnimationEnd={() => setWiggling(false)}
      className={cn(
        'inline-flex select-none items-center gap-1.5 rounded-pill border-2 px-3.5 py-2 text-[13px] font-semibold',
        'transition-[translate,scale,background-color] duration-150 hover:-translate-y-0.5 active:scale-[.92]',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit',
        'lg:px-5 lg:py-2.5 lg:text-[15px]',
        selected ? selectedStyles[variant] : 'border-kopi bg-krim text-kopi',
        wiggling && 'animate-wiggle',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
