'use client'

import { useSearchParams } from 'next/navigation'
import { IconAdjustments, IconToolsKitchen2 } from '@tabler/icons-react'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { ROUTES } from '@/routes/paths'
import { ResultView } from './components/ResultView'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** /hasil?sesi=<id>[&mode=surprise]: hasil rekomendasi untuk sesi dari POST /sessions. */
export function RecommendationPage() {
  const params = useSearchParams()
  const sessionId = params.get('sesi')
  const mode = params.get('mode') === 'surprise' ? 'surprise' : 'search'

  if (!sessionId || !UUID.test(sessionId)) {
    return (
      <EmptyState
        icon={IconToolsKitchen2}
        title="Belum ada preferensi"
        description="Isi preferensi dulu, nanti kami carikan makanan yang cocok."
        className="flex-1 justify-center"
      >
        <Button href={ROUTES.home}>
          <IconAdjustments size={20} aria-hidden="true" /> Isi preferensi
        </Button>
      </EmptyState>
    )
  }

  // key: setiap sesi baru mulai dari keadaan awal (loading).
  return <ResultView key={`${sessionId}-${mode}`} sessionId={sessionId} mode={mode} />
}
