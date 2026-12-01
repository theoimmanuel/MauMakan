'use client'

import { useAuth } from '@/context/AuthContext'
import { Alert } from './Alert'

/** Catatan untuk guest: data hanya milik sesi guest ini dan hilang setelah keluar. */
export function GuestNote({ children, className }) {
  const { user } = useAuth()
  if (!user?.is_guest) return null
  return (
    <Alert tone="info" className={className}>
      {children}
    </Alert>
  )
}
