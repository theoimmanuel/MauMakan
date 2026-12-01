import { IconAlertCircle, IconInfoCircle } from '@tabler/icons-react'
import { cn } from '@/utils/cn'

const tones = {
  error: { className: 'border-sambal bg-sambal-lt text-sambal-dk', icon: IconAlertCircle, role: 'alert' },
  info: { className: 'border-kunyit bg-kunyit-lt text-kopi', icon: IconInfoCircle, role: 'status' },
}

/** Kotak pesan singkat, mis. error dari server. */
export function Alert({ tone = 'error', className, children }) {
  const { className: toneClass, icon: Icon, role } = tones[tone]
  return (
    <div role={role} className={cn('flex items-start gap-2 rounded-md border-2 px-3.5 py-2.5 text-sm font-semibold', toneClass, className)}>
      <Icon size={20} className="mt-px shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}
