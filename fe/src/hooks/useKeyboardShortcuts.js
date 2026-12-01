'use client'

import { useEffect, useEffectEvent } from 'react'

function isTyping(target) {
  return target instanceof Element && (target.isContentEditable || Boolean(target.closest('input, textarea, select')))
}

/**
 * Shortcut keyboard global: { ArrowLeft: fn, f: fn, ... } (huruf tidak peka besar-kecil).
 * Tidak aktif saat fokus di kolom isian, saat tombol modifier ditekan, atau saat `enabled` false.
 */
export function useKeyboardShortcuts(bindings, { enabled = true } = {}) {
  const handle = useEffectEvent((event) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (isTyping(event.target)) return
    const action = bindings[event.key] ?? bindings[event.key.toLowerCase()]
    if (!action) return
    event.preventDefault()
    action()
  })

  useEffect(() => {
    if (!enabled) return undefined
    const listener = (event) => handle(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}
