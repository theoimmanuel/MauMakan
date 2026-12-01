import { IconCloudOff, IconRefresh } from '@tabler/icons-react'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

/** Data halaman gagal dimuat: pesan dari server dan tombol "Coba lagi". */
export function LoadError({ title = 'Gagal memuat', message, onRetry, className }) {
  return (
    <div role="alert" className={className}>
      <EmptyState variant="placeholder" icon={IconCloudOff} title={title} description={message}>
        <Button onClick={onRetry}>
          <IconRefresh size={20} aria-hidden="true" /> Coba lagi
        </Button>
      </EmptyState>
    </div>
  )
}
