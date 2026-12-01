import { Suspense } from 'react'
import { PageLoader } from '@/components/PageLoader'
import { AuthPage } from '@/features/auth/AuthPage'
import { PublicOnlyRoute } from '@/routes/PublicOnlyRoute'

export const metadata = { title: 'Masuk' }

export default function Page() {
  // Suspense diperlukan karena PublicOnlyRoute membaca ?next= dari URL.
  return (
    <Suspense fallback={<PageLoader label="Memeriksa sesi..." />}>
      <PublicOnlyRoute>
        <div className="animate-pop">
          <AuthPage />
        </div>
      </PublicOnlyRoute>
    </Suspense>
  )
}
