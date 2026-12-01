'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const MESSAGES = {
  unsupported: 'Browser ini tidak mendukung GPS. Ketik alamat atau nama daerah saja.',
  insecure: 'GPS hanya bisa dipakai lewat HTTPS. Ketik alamat atau nama daerah saja.',
  1: 'Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser, atau ketik alamat.',
  2: 'Lokasi belum bisa ditemukan. Coba lagi atau ketik alamat.',
  3: 'Terlalu lama mencari lokasi. Coba lagi atau ketik alamat.',
}

/**
 * Lokasi browser (Geolocation API).
 * status: 'idle' | 'loading' | 'success' | 'error'
 * locate() mengembalikan { lat, lng } atau null bila gagal (pesan ada di `error`).
 */
export function useGeolocation() {
  const [state, setState] = useState({ status: 'idle', error: '' })
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const locate = useCallback(() => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setState({ status: 'error', error: MESSAGES.insecure })
      return Promise.resolve(null)
    }
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', error: MESSAGES.unsupported })
      return Promise.resolve(null)
    }
    setState({ status: 'loading', error: '' })
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (mounted.current) setState({ status: 'success', error: '' })
          resolve({ lat: coords.latitude, lng: coords.longitude })
        },
        (failure) => {
          if (mounted.current) setState({ status: 'error', error: MESSAGES[failure.code] ?? MESSAGES[2] })
          resolve(null)
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
      )
    })
  }, [])

  const reset = useCallback(() => setState({ status: 'idle', error: '' }), [])

  return { ...state, locate, reset }
}
