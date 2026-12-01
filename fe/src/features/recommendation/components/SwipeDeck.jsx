'use client'

import { useCallback, useImperativeHandle, useRef, useState } from 'react'
import { useSwipe } from '@/hooks/useSwipe'
import { cn } from '@/utils/cn'
import { FoodCard } from './FoodCard'
import { SwipeStamp } from './SwipeStamp'

const LEAVE_MS = 280
const SWIPE_THRESHOLD_PX = 100

/**
 * Tumpukan kartu yang bisa digeser: kartu aktif di depan, kartu berikutnya di belakang.
 * Geser ke kanan = cocok (1), ke kiri = skip (-1). onSwiped(arah, kartu) dipanggil setelah
 * kartu keluar. `ref.current.swipe(arah)` dipakai tombol dan shortcut. Selama `disabled`
 * (mis. request sebelumnya belum selesai) kartu tidak bisa digeser.
 */
export function SwipeDeck({ cards, index, onSwiped, disabled = false, ref, className }) {
  const current = cards[index]
  const next = cards[index + 1]
  const [leaving, setLeaving] = useState(0)
  // Penjaga sinkron: dua tekan dalam satu tick tidak boleh mengeluarkan dua kartu.
  const busy = useRef(false)

  const swipe = useCallback(
    (direction) => {
      if (busy.current || disabled || !current) return false
      busy.current = true
      setLeaving(direction)
      setTimeout(() => {
        busy.current = false
        setLeaving(0)
        onSwiped(direction, current)
      }, LEAVE_MS)
      return true
    },
    [disabled, current, onSwiped],
  )
  useImperativeHandle(ref, () => ({ swipe }), [swipe])

  const { dx, dragging, handlers } = useSwipe({ onSwipe: swipe, threshold: SWIPE_THRESHOLD_PX, disabled: Boolean(leaving) || disabled })

  const offset = leaving ? 0 : dx
  const topStyle = leaving
    ? { transform: `translateX(${leaving * 120}vw) rotate(${leaving * 28}deg)`, opacity: 0 }
    : dragging
      ? { transform: `translateX(${dx}px) rotate(${dx / 15}deg)` }
      : undefined
  const likeOpacity = leaving === 1 ? 1 : Math.max(0, Math.min(1, offset / 90))
  const skipOpacity = leaving === -1 ? 1 : Math.max(0, Math.min(1, -offset / 90))

  return (
    <div className={cn('relative', className)}>
      {[next, current].map((card) => {
        if (!card) return null
        const isTop = card === current
        return (
          <div
            key={card.key}
            {...(isTop ? handlers : {})}
            aria-hidden={isTop ? undefined : true}
            style={isTop ? topStyle : undefined}
            className={cn(
              'absolute inset-0 touch-pan-y overflow-hidden rounded-[28px] border-[3px] border-kopi bg-white shadow-block select-none lg:rounded-[30px] lg:shadow-block-lg',
              'transition-[transform,translate,scale,rotate,opacity] duration-350 ease-[cubic-bezier(.2,1,.4,1)]',
              isTop ? 'cursor-grab active:cursor-grabbing' : 'translate-y-3 scale-95 rotate-2 opacity-90 lg:translate-y-3.5 lg:rotate-3',
              isTop && dragging && 'transition-none',
            )}
          >
            <FoodCard card={card} />
            {isTop && (
              <>
                <SwipeStamp className="left-[18px] -rotate-[14deg] border-daun text-daun" opacity={likeOpacity}>COCOK!</SwipeStamp>
                <SwipeStamp className="right-[18px] rotate-[14deg] border-sambal text-sambal" opacity={skipOpacity}>SKIP</SwipeStamp>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
