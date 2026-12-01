'use client'

import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/utils/cn'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
const subscribe = () => () => {}

/**
 * Modal dengan latar gelap. Tutup lewat Esc atau klik di luar kotak.
 * Fokus dikunci di dalam modal dan dikembalikan saat ditutup.
 */
export function Modal({ open, onClose, labelledBy, describedBy, className, children }) {
  const boxRef = useRef(null)
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  const close = useEffectEvent(() => onClose?.())

  useEffect(() => {
    if (!open) return undefined
    const box = boxRef.current
    const previouslyFocused = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(box.querySelector(FOCUSABLE) ?? box).focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== 'Tab') return
      const items = [...box.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus?.()
    }
  }, [open])

  if (!open || !mounted) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn(
          'w-full max-w-[420px] animate-boing rounded-xl border-[3px] border-kopi bg-krim px-5 py-6 text-center shadow-block outline-none',
          'lg:rounded-[30px] lg:px-8 lg:py-[34px] lg:shadow-block-lg',
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
