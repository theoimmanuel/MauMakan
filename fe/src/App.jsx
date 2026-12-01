'use client'

import { AuthProvider } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'

/**
 * Pembungkus seluruh aplikasi: hanya berisi provider global.
 * Routing ditangani App Router Next.js di `src/app/`.
 */
export default function App({ children }) {
  return (
    <AuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  )
}
