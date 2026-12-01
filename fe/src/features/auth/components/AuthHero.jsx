import { IconBowlChopsticks, IconLemon, IconMapPin, IconMoodTongue, IconPepper, IconWallet } from '@tabler/icons-react'
import { cn } from '@/utils/cn'

const blobs = [
  { icon: IconBowlChopsticks, className: 'size-[130px] bg-kunyit top-[60px] right-20', iconClassName: 'text-kopi' },
  { icon: IconLemon, className: 'size-[100px] bg-sambal bottom-[90px] right-[150px] [animation-delay:1s]', iconClassName: 'text-white' },
  { icon: IconPepper, className: 'size-20 bg-white bottom-[220px] right-10 [animation-delay:2s]', iconClassName: 'text-sambal' },
]

const features = [
  { icon: IconMoodTongue, label: 'Sesuai mood' },
  { icon: IconWallet, label: 'Ramah dompet' },
  { icon: IconMapPin, label: 'Dekat kamu' },
]

/** Kolom kiri halaman masuk (desktop). */
export function AuthHero({ className }) {
  return (
    <section
      className={cn(
        'relative flex-[1.1] flex-col justify-center overflow-hidden border-r-[3px] border-kopi bg-daun-lt bg-dots-daun p-16',
        className,
      )}
    >
      {blobs.map(({ icon: Icon, className: blobClass, iconClassName }) => (
        <span
          key={blobClass}
          aria-hidden="true"
          className={cn(
            'absolute grid animate-float place-items-center rounded-full border-[3px] border-kopi shadow-block',
            blobClass,
          )}
        >
          <Icon size={48} className={iconClassName} />
        </span>
      ))}

      <span
        aria-hidden="true"
        className="grid size-16 -rotate-6 place-items-center rounded-[18px] border-[2.5px] border-kopi bg-kunyit shadow-hard-sm"
      >
        <IconPepper size={36} />
      </span>
      <h1 className="mt-[22px] mb-[18px] text-[72px] leading-[.95]">
        Mau makan
        <br />
        <em className="not-italic text-sambal">apa?</em>
      </h1>
      <p className="max-w-[420px] text-lg text-kopi-soft">
        Bingung mau makan apa? Kasih tahu mood, budget, dan lokasimu. Sisanya biar kami yang pilihin.
      </p>
      <ul className="mt-[34px] flex flex-wrap gap-3">
        {features.map(({ icon: Icon, label }) => (
          <li
            key={label}
            className="flex items-center gap-1.5 rounded-pill border-[2.5px] border-kopi bg-white px-4 py-2 text-sm font-bold shadow-hard-sm"
          >
            <Icon size={18} aria-hidden="true" /> {label}
          </li>
        ))}
      </ul>
    </section>
  )
}
