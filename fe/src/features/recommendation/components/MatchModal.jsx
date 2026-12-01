'use client'

import { IconRoute } from '@tabler/icons-react'
import { Button } from '@/components/Button'
import { Confetti } from '@/components/Confetti'
import { Modal } from '@/components/Modal'
import { cn } from '@/utils/cn'
import { CardIcon } from './CardIcon'

function describe(card) {
  return card.distance ? `${card.placeName}, cuma ${card.distance} dari kamu.` : `${card.placeName}.`
}

/** Modal "Cocok banget!" setelah Like, dengan confetti dan tombol rute (`maps_url`, Google Maps dari koordinat). */
export function MatchModal({ card, onClose, onRoute }) {
  return (
    <Modal open={Boolean(card)} onClose={onClose} labelledBy="cocok-judul" describedBy="cocok-teks">
      {card && (
        <>
          <Confetti />
          <div className={cn('mx-auto mb-3.5 grid size-[110px] -rotate-6 place-items-center rounded-xl border-[3px] border-kopi', card.tone)}>
            <CardIcon card={card} size={60} />
          </div>
          <h2 id="cocok-judul" className="text-[28px] text-daun-dk lg:text-[34px]">Cocok banget!</h2>
          <p id="cocok-teks" className="mt-1.5 mb-4 text-sm text-kopi-soft lg:mb-5 lg:text-[15px]">{describe(card)}</p>
          <div className="flex flex-col gap-2.5 lg:flex-row-reverse">
            {card.mapsUrl && (
              <Button
                href={card.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="daun"
                className="lg:flex-1 lg:text-[15px]"
                onClick={onRoute}
              >
                Lihat rute <IconRoute size={20} aria-hidden="true" />
              </Button>
            )}
            <Button variant="white" className="lg:flex-1 lg:text-[15px]" onClick={onClose}>
              <span className="lg:hidden">Lanjut lihat lainnya</span>
              <span className="hidden lg:inline">Lihat lainnya</span>
            </Button>
          </div>
        </>
      )}
    </Modal>
  )
}
