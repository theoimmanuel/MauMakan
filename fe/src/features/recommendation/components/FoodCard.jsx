import { IconFlame, IconMapPin, IconWallet } from '@tabler/icons-react'
import { Tag } from '@/components/Tag'
import { cn } from '@/utils/cn'
import { CardIcon } from './CardIcon'

/**
 * Isi kartu rekomendasi: ikon sesuai tipe makanan (OSM tanpa foto), persen cocok (`match_percent`
 * backend), nama tempat, harga (atau "Harga belum tercatat"), jarak, tag mood/tipe, dan menu lokal
 * (atau alamat). Tanpa alasan. Bingkai dan geseran diatur oleh SwipeDeck.
 */
export function FoodCard({ card }) {
  return (
    <article aria-label={card.title} className="flex h-full flex-col">
      <div className={cn('relative grid h-[190px] shrink-0 place-items-center border-b-[3px] border-kopi lg:h-[clamp(150px,22vh,220px)]', card.tone)}>
        <CardIcon card={card} stroke={1.5} className="size-[110px] lg:size-[120px]" />
        {card.score !== null && (
          <span className="absolute right-4 -bottom-3.5 flex items-center gap-1 rounded-pill border-[2.5px] border-kopi bg-kunyit px-3 py-1 text-xs font-bold lg:right-[18px] lg:-bottom-4 lg:px-3.5 lg:text-[13px]">
            <IconFlame size={14} aria-hidden="true" /> {card.score}% cocok
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-4 pt-[18px] pb-3.5 lg:gap-2.5 lg:px-[22px] lg:pt-[22px] lg:pb-4">
        <div>
          <h2 className="line-clamp-2 text-[22px] leading-[1.1] lg:text-[26px]">{card.title}</h2>
          {card.subtitle && <p className="mt-1 line-clamp-1 text-[13px] text-kopi-soft lg:text-sm">{card.subtitle}</p>}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] font-semibold text-kopi-soft lg:gap-x-4 lg:text-sm">
          <span className="flex items-center gap-1">
            <IconWallet size={16} aria-hidden="true" /> {card.price}
          </span>
          {card.distance && (
            <span className="flex items-center gap-1">
              <IconMapPin size={16} aria-hidden="true" /> ±{card.distance}
            </span>
          )}
        </div>
        {(card.moodTags.length > 0 || card.typeTags.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {card.moodTags.map((tag) => (
              <Tag key={tag} variant="mood">{tag}</Tag>
            ))}
            {card.typeTags.map((tag) => (
              <Tag key={tag} variant="type">{tag}</Tag>
            ))}
          </div>
        )}

        <div className="mt-auto border-t-2 border-dashed border-krim-dk pt-2 lg:pt-2.5">
          <p className="mb-1 text-[11px] font-bold tracking-[.04em] text-kopi-soft uppercase">{card.section.label}</p>
          {card.section.rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-3 py-1 text-[13px] lg:text-sm">
              <span className="line-clamp-2">{row.label}</span>
              {row.value && <b className="shrink-0 text-daun-dk">{row.value}</b>}
            </div>
          ))}
        </div>
      </div>
    </article>
  )
}
