'use client'

import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/utils/cn'

const COLORS = ['bg-sambal', 'bg-daun', 'bg-kunyit', 'bg-kopi']
const PIECES = 60
const subscribe = () => () => {}

// Sebaran tetap (bukan acak) supaya render murni; hasilnya tetap terlihat acak.
const pieces = Array.from({ length: PIECES }, (_, i) => ({
  left: `${(i * 61.8) % 100}vw`,
  delay: `${((i * 7) % 10) / 20}s`,
  color: COLORS[i % COLORS.length],
  round: i % 3 === 0,
}))

/** Hujan confetti satu kali di seluruh layar (dipakai modal Cocok). */
export function Confetti() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  if (!mounted) return null
  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {pieces.map((piece, i) => (
        <span
          key={i}
          style={{ left: piece.left, animationDelay: piece.delay }}
          className={cn('absolute -top-3 h-3.5 w-2.5 animate-fall lg:h-4 lg:w-3', piece.color, piece.round ? 'rounded-full' : 'rounded-[2px]')}
        />
      ))}
    </div>,
    document.body,
  )
}
