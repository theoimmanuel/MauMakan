'use client'

import { useCallback, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { getDisplayName } from '@/utils/user'

/**
 * Mengirim form masuk/daftar/guest ke AuthContext.
 * `pending` berisi mode yang sedang diproses ('login' | 'register' | 'guest') atau null.
 */
export function useAuthForm() {
  const { signIn } = useAuth()
  const toast = useToast()
  const [pending, setPending] = useState(null)
  const [serverError, setServerError] = useState('')

  const submit = useCallback(
    async (mode, values = {}) => {
      if (pending) return false
      setPending(mode)
      setServerError('')
      try {
        const user = await signIn(mode, values)
        toast(`Selamat datang, ${getDisplayName(user)}!`)
        // `pending` dibiarkan terisi: halaman langsung pindah setelah berhasil.
        return true
      } catch (error) {
        setServerError(error.message)
        setPending(null)
        return false
      }
    },
    [pending, signIn, toast],
  )

  const clearServerError = useCallback(() => setServerError(''), [])

  return { pending, serverError, submit, clearServerError }
}
