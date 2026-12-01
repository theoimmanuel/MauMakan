import { cn } from '@/utils/cn'

const sizes = {
  sm: 'size-9 border-2 text-base', // topbar desktop
  md: 'size-[42px] border-[2.5px] text-lg', // sapaan Home mobile
  lg: 'size-16 border-[2.5px] text-[26px]', // kartu profil mobile
  xl: 'size-24 border-[3px] text-[40px]', // kartu profil desktop
}

const tones = {
  daun: 'bg-daun text-white',
  kunyit: 'bg-kunyit text-kopi',
}

/** Avatar inisial. Dekoratif: nama ditampilkan oleh elemen di sebelahnya. */
export function Avatar({ name, size = 'md', tone = 'daun', className }) {
  const initial = (name?.trim()?.[0] ?? '?').toUpperCase()
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full border-kopi font-display font-semibold',
        sizes[size],
        tones[tone],
        className,
      )}
    >
      {initial}
    </span>
  )
}
