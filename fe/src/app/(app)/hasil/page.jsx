import { Suspense } from 'react'
import { PageLoader } from '@/components/PageLoader'
import { RecommendationPage } from '@/features/recommendation/RecommendationPage'

export const metadata = { title: 'Rekomendasi' }

export default function Page() {
  // Suspense diperlukan karena halaman membaca ?sesi= dari URL.
  return (
    <Suspense fallback={<PageLoader />}>
      <RecommendationPage />
    </Suspense>
  )
}
