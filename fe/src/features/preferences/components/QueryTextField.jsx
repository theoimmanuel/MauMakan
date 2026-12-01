'use client'

import { QUERY_TEXT_MAX_LENGTH, QUERY_TEXT_PLACEHOLDER } from '@/constants/preferences'
import { cn } from '@/utils/cn'

/** Kolom teks bebas "Ceritain maunya apa" (opsional, maksimal 200 karakter) dengan penghitung karakter. */
export function QueryTextField({ value, onChange, error }) {
  const length = value.length
  const near = length >= QUERY_TEXT_MAX_LENGTH - 20
  return (
    <>
      <textarea
        id="query-text"
        name="query_text"
        aria-label="Ceritain maunya apa"
        aria-describedby={cn('query-text-hitung', error && 'query-text-pesan')}
        aria-invalid={error ? true : undefined}
        rows={2}
        maxLength={QUERY_TEXT_MAX_LENGTH}
        placeholder={QUERY_TEXT_PLACEHOLDER}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'block w-full resize-none rounded-md border-2 bg-krim px-3.5 py-[11px] font-sans text-[13px] text-kopi outline-none transition-shadow',
          'placeholder:text-kopi-soft/70 focus:shadow-focus lg:text-sm',
          error ? 'border-sambal' : 'border-kopi',
        )}
      />
      <div className="mt-1 flex items-start justify-between gap-3 text-[11px] font-semibold lg:text-xs">
        <span id="query-text-pesan" role={error ? 'alert' : undefined} className="text-sambal-dk">
          {error}
        </span>
        <span id="query-text-hitung" aria-live="polite" className={cn('shrink-0', near ? 'text-sambal-dk' : 'text-kopi-soft')}>
          {length}/{QUERY_TEXT_MAX_LENGTH}
        </span>
      </div>
    </>
  )
}
