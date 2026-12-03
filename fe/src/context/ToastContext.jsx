'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Toast } from '@/components/Toast'

const ToastContext = createContext(null)
const DEFAULT_DURATION = 1800

export function ToastProvider({ children }) {
  const [state, setState] = useState({ message: '', visible: false })
  const timerRef = useRef(null)

  const toast = useCallback((message, duration = DEFAULT_DURATION) => {
    clearTimeout(timerRef.current)
    setState({ message, visible: true })
    timerRef.current = setTimeout(() => setState((current) => ({ ...current, visible: false })), duration)
  }, [])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <Toast message={state.message} visible={state.visible} />
    </ToastContext.Provider>
  )
}

/** Mengembalikan fungsi `toast(pesan, durasiMs?)`. */
export function useToast() {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast harus dipakai di dalam ToastProvider.')
  return toast
}
