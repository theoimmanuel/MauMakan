import { IconListDetails } from '@tabler/icons-react'
import { Kbd } from '@/components/Kbd'
import { cn } from '@/utils/cn'
import { CardIcon } from './CardIcon'

const SHORTCUTS = [
  ['Skip', '←'],
  ['Cocok', '→'],
  ['Favorit', 'F'],
]

/** Panel samping desktop: daftar kartu di deck dan petunjuk shortcut. */
export function UpNextPanel({ cards, index, className }) {
  return (
    <aside aria-label="Daftar pilihan" className={cn('rounded-[22px] border-[3px] border-kopi bg-white p-[18px] text-left shadow-[5px_5px_0_var(--color-kopi)]', className)}>
      <h2 className="mb-3 flex items-center gap-1.5 text-[17px]">
        <IconListDetails size={20} className="text-sambal" aria-hidden="true" /> Daftar pilihan
      </h2>
      <ol>
        {cards.map((card, i) => (
            <li
              key={card.key}
              aria-current={i === index ? 'true' : undefined}
              className={cn(
                'flex items-center gap-2.5 border-b-2 border-dashed border-krim-dk py-2 text-[13px] font-semibold last:border-b-0',
                i < index && 'line-through opacity-40',
                i === index && 'text-sambal-dk',
              )}
            >
              <span className={cn('grid size-[38px] shrink-0 place-items-center rounded-[11px] border-2 border-kopi text-kopi', card.tone)}>
                <CardIcon card={card} size={20} />
              </span>
              <span className="line-clamp-2">{card.title}</span>
            </li>
        ))}
      </ol>
      <dl className="mt-3.5 grid gap-2 border-t-2 border-krim-dk pt-3 text-xs font-semibold text-kopi-soft">
        {SHORTCUTS.map(([label, key]) => (
          <div key={key} className="flex items-center justify-between">
            <dt>{label}</dt>
            <dd><Kbd>{key}</Kbd></dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}
