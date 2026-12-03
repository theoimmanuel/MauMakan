'use client'

import { useId } from 'react'
import { cn } from '@/utils/cn'

const variants = {
  // Kolom form (masuk/daftar)
  default: 'border-[2.5px] bg-white px-4 py-[13px] text-sm lg:py-3.5 lg:text-[15px]',
  // Kolom kecil di dalam kartu (mis. lokasi di Home)
  soft: 'border-2 bg-krim px-3.5 py-[11px] text-[13px] lg:text-sm',
}

/** Input dengan label dan pesan error di bawah field. */
export function Input({ label, error, id, variant = 'default', className, inputClassName, ...props }) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-bold lg:text-[13px]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'w-full min-w-0 rounded-md font-sans text-kopi outline-none transition-shadow placeholder:text-kopi-soft/70 focus:shadow-focus',
          variants[variant],
          error ? 'border-sambal' : 'border-kopi',
          inputClassName,
        )}
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1 text-[11px] font-semibold text-sambal-dk lg:text-xs">
          {error}
        </p>
      )}
    </div>
  )
}
