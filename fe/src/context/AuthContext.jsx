'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { onUnauthorized } from '@/services/apiClient'
import { getCurrentUser, login, loginAsGuest, logout, register } from '@/services/authApi'

const AuthContext = createContext(null)

const signInModes = {
  login,
  register,
  guest: () => loginAsGuest(),
}

/**
 * Menyimpan pengguna yang masuk dan memulihkan sesi lewat /auth/me.
 * status: 'loading' (memeriksa sesi) | 'authenticated' | 'unauthenticated'
 * reason: alasan tidak bersesi: 'logout' (keluar sendiri) | 'expired' (token ditolak server) | null
 * error: pesan saat sesi gagal dipulihkan (mis. server tidak terjangkau)
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, error: '', reason: null })

  useEffect(() => {
    let cancelled = false
    getCurrentUser()
      .then((user) => {
        if (cancelled) return
        setState((current) =>
          user
            ? { status: 'authenticated', user, error: '', reason: null }
            : { status: 'unauthenticated', user: null, error: '', reason: current.reason },
        )
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'unauthenticated', user: null, error: error.message, reason: null })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Request bertoken yang ditolak 401 berarti sesi kedaluwarsa.
  useEffect(
    () => onUnauthorized(() => setState({ status: 'unauthenticated', user: null, error: '', reason: 'expired' })),
    [],
  )

  const signIn = useCallback(async (mode, credentials) => {
    const start = signInModes[mode]
    if (!start) throw new Error('Mode autentikasi tidak valid.')
    const user = await start(credentials)
    setState({ status: 'authenticated', user, error: '', reason: null })
    return user
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logout()
    } catch {
      // Token lokal sudah dihapus oleh logout(); sesi di server berakhir sendiri.
    } finally {
      setState({ status: 'unauthenticated', user: null, error: '', reason: 'logout' })
    }
  }, [])

  const value = useMemo(() => ({ ...state, signIn, signOut }), [state, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.')
  return context
}
