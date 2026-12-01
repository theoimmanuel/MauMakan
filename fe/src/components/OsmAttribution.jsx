import { OSM_ATTRIBUTION } from '@/constants/places'
import { cn } from '@/utils/cn'

/** Atribusi wajib data tempat (ODbL): "Data tempat © OpenStreetMap contributors" dengan tautan hak cipta. */
export function OsmAttribution({ prefix = 'Data tempat', className }) {
  return (
    <p translate="no" className={cn('text-[11px] text-atribusi', className)}>
      {prefix && `${prefix} `}
      <a
        href={OSM_ATTRIBUTION.href}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-sm underline underline-offset-2 hover:text-kopi focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit"
      >
        {OSM_ATTRIBUTION.label}
      </a>
    </p>
  )
}
