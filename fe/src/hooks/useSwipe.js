'use client'

import { useRef, useState } from 'react'

// Gerakan di bawah ini dianggap klik/tap biasa (tautan di kartu tetap bisa diklik).
const DRAG_START_PX = 6

/**
 * Geser horizontal dengan pointer (mouse, sentuh, pena).
 * Melewati `threshold` px lalu dilepas → onSwipe(1) ke kanan atau onSwipe(-1) ke kiri.
 * Mengembalikan { dx, dragging, handlers } untuk dipasang di elemen yang digeser.
 */
export function useSwipe({ onSwipe, threshold = 100, disabled = false }) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gesture = useRef(null)

  function finish() {
    const current = gesture.current
    gesture.current = null
    setDragging(false)
    setDx(0)
    if (current?.dragging && Math.abs(current.dx) > threshold) onSwipe(current.dx > 0 ? 1 : -1)
  }

  const handlers = {
    onPointerDown(event) {
      if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return
      gesture.current = { startX: event.clientX, dx: 0, dragging: false, pointerId: event.pointerId }
    },
    onPointerMove(event) {
      const current = gesture.current
      if (!current || current.pointerId !== event.pointerId) return
      current.dx = event.clientX - current.startX
      if (!current.dragging && Math.abs(current.dx) > DRAG_START_PX) {
        current.dragging = true
        event.currentTarget.setPointerCapture(event.pointerId)
        setDragging(true)
      }
      if (current.dragging) setDx(current.dx)
    },
    onPointerUp: finish,
    onPointerCancel: finish,
  }

  return { dx, dragging, handlers }
}
