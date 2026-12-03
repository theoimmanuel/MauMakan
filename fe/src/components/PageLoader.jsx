import { IconLoader2 } from '@tabler/icons-react'

/** Tampilan sementara satu layar penuh (mis. saat memeriksa sesi). */
export function PageLoader({ label = 'Memuat...' }) {
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 text-kopi-soft">
      <IconLoader2 size={40} className="animate-spin text-sambal" aria-hidden="true" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  )
}
