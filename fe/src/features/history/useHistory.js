'use client'

import { useCallback, useEffect, useState } from 'react'
import { HISTORY_PAGE_SIZE, listHistory } from '@/services/historyApi'

/** Kunci unik satu baris riwayat. */
export const historyKey = (item) => `${item.action}:${item.session_id ?? ''}:${item.place?.id}:${item.created_at}`

function merge(current, incoming) {
  const seen = new Set(current.map(historyKey))
  return [...current, ...incoming.filter((item) => !seen.has(historyKey(item)))]
}

/**
 * Riwayat dari GET /history, per halaman.
 * status: 'loading' (halaman pertama) | 'loading-more' | 'ready' | 'error' (halaman pertama gagal).
 * Gagal memuat halaman berikutnya tidak membuang yang sudah tampil: `moreError` diisi.
 */
export function useHistory() {
  const [state, setState] = useState({ status: 'loading', items: [], hasMore: false, error: null, moreError: null })
  const offset = state.status === 'loading-more' ? state.items.length : 0

  useEffect(() => {
    if (state.status !== 'loading' && state.status !== 'loading-more') return undefined
    const controller = new AbortController()
    listHistory({ limit: HISTORY_PAGE_SIZE, offset, signal: controller.signal })
      .then((data) => {
        const items = data?.items ?? []
        setState((current) => ({
          status: 'ready',
          items: offset === 0 ? items : merge(current.items, items),
          hasMore: Boolean(data?.has_more),
          error: null,
          moreError: null,
        }))
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState((current) =>
          offset === 0 ? { ...current, status: 'error', error } : { ...current, status: 'ready', moreError: error },
        )
      })
    return () => controller.abort()
  }, [state.status, offset])

  const reload = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading', error: null, moreError: null }))
  }, [])

  const loadMore = useCallback(() => {
    setState((current) =>
      current.status === 'ready' && current.hasMore ? { ...current, status: 'loading-more', moreError: null } : current,
    )
  }, [])

  return { ...state, reload, loadMore }
}
