import Link from 'next/link'
import { cn } from '@/utils/cn'

const variants = {
  sambal: 'border-kopi bg-sambal text-white',
  daun: 'border-kopi bg-daun text-white',
  white: 'border-kopi bg-white text-kopi',
  ghost: 'border-dashed border-daun bg-transparent text-daun-dk',
}

const sizes = {
  md: 'px-[22px] py-[14px] text-[17px]',
  sm: 'px-4 py-3 text-[15px]',
}

// Efek tekan: tombol naik saat hover (desktop) dan turun ke posisi bayangan saat ditekan.
const solidMotion = {
  md: 'shadow-hard lg:shadow-hard-lg not-disabled:hover:-translate-y-0.5 not-disabled:hover:shadow-hard-hover not-disabled:active:translate-y-1 not-disabled:active:shadow-none',
  sm: 'shadow-hard-sm not-disabled:hover:-translate-y-0.5 not-disabled:hover:shadow-hard not-disabled:active:translate-y-[3px] not-disabled:active:shadow-none',
}
const ghostMotion = 'not-disabled:hover:bg-daun-lt not-disabled:active:scale-[.98]'

/**
 * Tombol utama. Varian: sambal, daun, white, ghost (garis putus-putus).
 * Dengan `href`, tombol dirender sebagai tautan Next.js.
 */
export function Button({
  variant = 'sambal',
  size = 'md',
  fullWidth = false,
  href,
  type = 'button',
  className,
  children,
  ...props
}) {
  const classes = cn(
    'inline-flex items-center justify-center gap-2 rounded-pill border-[2.5px] font-display font-semibold leading-tight',
    'transition-[translate,scale,box-shadow,background-color] duration-100',
    'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit',
    'disabled:cursor-not-allowed disabled:opacity-60',
    variants[variant],
    sizes[size],
    variant === 'ghost' ? ghostMotion : solidMotion[size],
    fullWidth && 'w-full',
    className,
  )

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}
