'use client'

import { cn } from '@/utils/cn'

/**
 * Tab pil dengan latar sambal yang bergeser ke tab aktif (mis. Masuk/Daftar).
 * `tabs`: [{ value, label }]. Dengan `idPrefix`, tiap tab menunjuk panel
 * ber-id `${idPrefix}-panel-${value}` dan tab ber-id `${idPrefix}-tab-${value}`.
 */
export function Tabs({ tabs, value, onChange, label, idPrefix, className }) {
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.value === value))

  function handleKeyDown(event) {
    const keys = { ArrowLeft: -1, ArrowRight: 1 }
    let next
    if (event.key in keys) next = (activeIndex + keys[event.key] + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return
    event.preventDefault()
    onChange(tabs[next].value)
    event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('relative flex rounded-pill border-[2.5px] border-kopi bg-white p-1', className)}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-pill bg-sambal transition-transform duration-300 ease-[cubic-bezier(.2,1.3,.4,1)]"
        style={{
          width: `calc((100% - 8px) / ${tabs.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {tabs.map((tab, index) => {
        const active = index === activeIndex
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={idPrefix ? `${idPrefix}-tab-${tab.value}` : undefined}
            aria-controls={idPrefix ? `${idPrefix}-panel-${tab.value}` : undefined}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={handleKeyDown}
            className={cn(
              'relative z-10 flex-1 rounded-pill py-2.5 font-display text-[15px] font-semibold transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit lg:py-[11px] lg:text-base',
              active ? 'text-white' : 'text-kopi',
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
