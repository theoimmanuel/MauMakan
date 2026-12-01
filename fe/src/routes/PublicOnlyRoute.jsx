'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { PageLoader } from '@/components/PageLoader'
import { useAuth } from '@/context/AuthContext'
import { safeRedirectPath } from '@/routes/paths'

/** Halaman masuk: pengguna yang sudah punya sesi langsung diteruskan ke tujuan. */
export function PublicOnlyRoute({ children }) {
  const { status } = useAuth()
  const router = useRouter()
  const next = safeRedirectPath(useSearchParams().get('next'))

  useEffect(() => {
    if (status === 'authenticated') router.replace(next)
  }, [status, next, router])

  if (status !== 'unauthenticated') return <PageLoader label="Memeriksa sesi..." />
  return children
}
