'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Mengembalikan true/false sesuai media query, atau null saat render di server
 * (lebar layar belum diketahui) sehingga pemanggil bisa jatuh ke CSS responsif.
 */
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => null,
  )
}
