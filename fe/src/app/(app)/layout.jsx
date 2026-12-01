import { AppShell } from '@/layouts/AppShell'
import { ProtectedRoute } from '@/routes/ProtectedRoute'

// Semua halaman di grup ini butuh sesi dan memakai TopBar/BottomNav.
export default function AppLayout({ children }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  )
}
