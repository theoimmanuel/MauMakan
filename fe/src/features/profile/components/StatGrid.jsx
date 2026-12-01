import { IconRefresh } from '@tabler/icons-react'
import { cn } from '@/utils/cn'

const ITEMS = [
  { key: 'liked', label: 'Dipilih' },
  { key: 'favorites', label: 'Favorit' },
  { key: 'skipped', label: 'Di-skip' },
]

/** Tiga angka statistik dari server. Selama memuat angka berkedip; bila gagal ada tombol coba lagi. */
export function StatGrid({ status, stats, error, onRetry }) {
  return (
    <section aria-labelledby="statistik-judul" aria-busy={status === 'loading'}>
      <h2 id="statistik-judul" className="sr-only">
        Statistik
      </h2>
      <dl className="grid grid-cols-3 gap-2.5 lg:gap-4">
        {ITEMS.map((item) => (
          <div
            key={item.key}
            className="flex flex-col-reverse rounded-md border-[2.5px] border-kopi bg-white p-3 text-center lg:rounded-[20px] lg:border-[3px] lg:p-[18px] lg:shadow-block-sm"
          >
            <dt className="text-[11px] font-semibold text-kopi-soft lg:text-[13px]">{item.label}</dt>
            <dd
              className={cn(
                'font-display text-2xl leading-[1.1] font-semibold text-daun-dk lg:text-[38px]',
                status === 'loading' && 'animate-pulse text-krim-dk',
              )}
            >
              {status === 'ready' ? stats[item.key] : '–'}
            </dd>
          </div>
        ))}
      </dl>
      {status === 'error' && (
        <p role="alert" className="mt-2.5 flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-sambal-dk">
          Statistik gagal dimuat: {error?.message}
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-sm underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit"
          >
            <IconRefresh size={14} aria-hidden="true" /> Coba lagi
          </button>
        </p>
      )}
    </section>
  )
}
