'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { PageLoader } from '@/components/PageLoader'
import { useAuth } from '@/context/AuthContext'
import { ROUTES } from '@/routes/paths'

/** Halaman yang butuh sesi: tanpa sesi, pengguna diarahkan ke /masuk?next=<path>. */
export function ProtectedRoute({ children }) {
  const { status, reason } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (status !== 'unauthenticated') return
    // Setelah keluar sendiri, tidak perlu kembali ke halaman terakhir.
    if (reason === 'logout') router.replace(ROUTES.login)
    // Query ikut disimpan (mis. /hasil?sesi=...) agar setelah masuk kembali ke hasil yang sama.
    else router.replace(`${ROUTES.login}?next=${encodeURIComponent(pathname + window.location.search)}`)
  }, [status, reason, pathname, router])

  if (status !== 'authenticated') return <PageLoader label="Memeriksa sesi..." />
  return children
}
