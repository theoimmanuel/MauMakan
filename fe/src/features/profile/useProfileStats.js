'use client'

import { useCallback, useEffect, useState } from 'react'
import { getStats } from '@/services/statsApi'

/** Statistik Profil dari GET /stats, dimuat setiap kali halaman dibuka. status: 'loading' | 'ready' | 'error'. */
export function useProfileStats() {
  const [state, setState] = useState({ status: 'loading', stats: null, error: null })

  useEffect(() => {
    if (state.status !== 'loading') return undefined
    const controller = new AbortController()
    getStats({ signal: controller.signal })
      .then((stats) => setState({ status: 'ready', stats, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState((current) => ({ ...current, status: 'error', error }))
      })
    return () => controller.abort()
  }, [state.status])

  const retry = useCallback(() => setState((current) => ({ ...current, status: 'loading', error: null })), [])

  return { ...state, retry }
}
