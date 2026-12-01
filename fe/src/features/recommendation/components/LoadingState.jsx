'use client'

import { useEffect, useState } from 'react'
import { IconBowlChopsticks, IconChefHat, IconFlame, IconPepper } from '@tabler/icons-react'
import { ProgressBar } from '@/components/ProgressBar'

const STEPS = ['Mencocokkan mood kamu', 'Ngecek isi dompet', 'Nyari warung terdekat', 'Hampir siap!']
// Bar mendekati batas ini selama menunggu dan baru penuh saat respons datang.
const WAITING_CAP = 90
const TICK_MS = 120

const flying = [
  { icon: IconPepper, delay: '' },
  { icon: IconBowlChopsticks, delay: '[animation-delay:.25s]' },
  { icon: IconFlame, delay: '[animation-delay:.5s]' },
]

/**
 * Layar memuat. Progres mengikuti permintaan nyata: naik pelan mendekati 90%
 * selama menunggu, dan baru 100% saat `done` (respons sudah datang).
 */
export function LoadingState({ done = false }) {
  const [waiting, setWaiting] = useState(0)

  useEffect(() => {
    if (done) return undefined
    const timer = setInterval(() => setWaiting((value) => value + (WAITING_CAP - value) * 0.06), TICK_MS)
    return () => clearInterval(timer)
  }, [done])

  const progress = done ? 100 : waiting
  const step = STEPS[Math.min(STEPS.length - 1, Math.floor(progress / 26))]

  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div aria-hidden="true" className="mb-2 flex gap-10 text-daun-dk lg:mb-3.5">
        {flying.map(({ icon: Icon, delay }) => (
          <Icon key={delay} className={`size-[30px] animate-fly lg:size-[34px] ${delay}`} />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="grid animate-shake place-items-center text-sambal lg:size-[150px] lg:rounded-full lg:border-[3px] lg:border-kopi lg:bg-white lg:shadow-block"
      >
        <IconChefHat className="size-24 lg:size-20" />
      </div>
      <h1 className="mt-5 text-2xl lg:mt-6 lg:text-[34px]">Meracik rekomendasi...</h1>
      <p aria-live="polite" className="mt-1.5 min-h-5 text-[13px] text-kopi-soft lg:text-[15px]">
        {step}
      </p>
      <ProgressBar value={progress} label="Meracik rekomendasi" className="mt-[18px] lg:mt-5" />
    </div>
  )
}
