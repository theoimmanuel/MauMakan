import { cn } from '@/utils/cn'

/**
 * Pesan singkat di bawah layar (di atas navigasi bawah pada mobile).
 * Selalu dirender agar pembaca layar mengumumkan setiap pesan baru.
 */
export function Toast({ message, visible }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed bottom-24 left-1/2 z-[60] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-pill bg-kopi px-[18px] py-2.5 text-center text-[13px] font-semibold text-white',
        'transition-[opacity,translate] duration-250 lg:bottom-8 lg:px-[22px] lg:py-3 lg:text-sm',
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0',
      )}
    >
      {message}
    </div>
  )
}
