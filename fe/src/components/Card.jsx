import { cn } from '@/utils/cn'

const shadows = {
  none: '',
  sm: 'shadow-block-sm',
  md: 'shadow-block',
  lg: 'shadow-block-lg',
}

const tones = {
  white: 'bg-white',
  krim: 'bg-krim',
  kunyit: 'bg-kunyit-lt',
  daun: 'bg-daun-lt',
  sambal: 'bg-sambal text-white',
}

/** Kartu dasar: garis kopi 3 px, sudut membulat, dan bayangan keras. */
export function Card({ as: Component = 'div', tone = 'white', shadow = 'md', className, ...props }) {
  return (
    <Component
      className={cn('rounded-lg border-[3px] border-kopi lg:rounded-xl', tones[tone], shadows[shadow], className)}
      {...props}
    />
  )
}
