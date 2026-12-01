import { IconAdjustments } from '@tabler/icons-react'
import { Button } from '@/components/Button'
import { ROUTES } from '@/routes/paths'

/**
 * Wadah loading dan hasil. Mobile: layar biasa. Desktop: panggung kunyit bertitik
 * dengan tombol "Ubah preferensi" di pojok kiri atas.
 */
export function ResultStage({ children }) {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip lg:items-center lg:justify-center lg:overflow-hidden lg:rounded-xl lg:border-[3px] lg:border-kopi lg:bg-kunyit lg:bg-dots-kopi lg:px-8 lg:pt-20 lg:pb-8">
      <div className="absolute top-5 left-5 z-10 hidden lg:block">
        <Button href={ROUTES.home} variant="white" size="sm">
          <IconAdjustments size={18} aria-hidden="true" /> Ubah preferensi
        </Button>
      </div>
      {children}
    </div>
  )
}
