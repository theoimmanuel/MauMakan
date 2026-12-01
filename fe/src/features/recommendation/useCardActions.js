'use client'

import { useCallback, useRef, useState } from 'react'
import { useFavorites } from '@/context/FavoritesContext'
import { useToast } from '@/context/ToastContext'
import { addFavorite } from '@/services/favoriteApi'
import { recordChoice } from '@/services/historyApi'
import { sendSwipe } from '@/services/swipeApi'
import { copyText } from '@/utils/clipboard'

/**
 * Aksi kartu: Like/Skip (POST /swipes dengan item_id), Favorit (POST /favorites dengan place_id),
 * Bagikan (salin maps_url), dan Lihat rute (POST /history). Hanya satu aksi ke server berjalan pada satu waktu.
 *
 * Kartu keluar lebih dulu (animasi), lalu Like/Skip dikirim; bila gagal, kartu dikembalikan.
 * Like yang tersimpan membuka modal Cocok (`matched`).
 */
export function useCardActions({ deckRef, current, advance, goBack }) {
  const toast = useToast()
  const { added: favoriteAdded } = useFavorites()
  const [pending, setPending] = useState(null)
  const [matched, setMatched] = useState(null)
  // Penjaga sinkron terhadap tekan ganda sebelum state sempat diperbarui.
  const running = useRef(null)

  const run = useCallback(async (kind, task) => {
    if (running.current) return
    running.current = kind
    setPending(kind)
    try {
      await task()
    } finally {
      running.current = null
      setPending(null)
    }
  }, [])

  /** Dipanggil SwipeDeck setelah kartu keluar (dari geser, tombol, atau shortcut). */
  const handleSwiped = useCallback(
    (direction, card) => {
      advance()
      const action = direction > 0 ? 'like' : 'skip'
      run('swipe', async () => {
        try {
          await sendSwipe({ itemId: card.itemId, action })
          if (action === 'like') setMatched(card)
        } catch (error) {
          goBack()
          toast(`Pilihan belum tersimpan: ${error.message}`)
        }
      })
    },
    [advance, goBack, run, toast],
  )

  const swipe = useCallback(
    (direction) => {
      if (running.current) return
      deckRef.current?.swipe(direction)
    },
    [deckRef],
  )

  const favorite = useCallback(() => {
    if (!current?.placeId) return
    run('favorite', async () => {
      try {
        const { created } = await addFavorite(current.placeId)
        favoriteAdded(current)
        toast(created ? 'Disimpan ke favorit' : 'Sudah ada di favorit')
      } catch (error) {
        toast(error.message)
      }
    })
  }, [current, favoriteAdded, run, toast])

  const share = useCallback(async () => {
    if (!current?.mapsUrl) {
      toast('Belum ada link untuk dibagikan')
      return
    }
    const copied = await copyText(current.mapsUrl)
    toast(copied ? `Link ${current.placeName} disalin!` : 'Gagal menyalin link')
  }, [current, toast])

  /** "Lihat rute": tautan dibuka oleh browser; pilihan dicatat di riwayat (tidak menghalangi). */
  const chooseRoute = useCallback(() => {
    const card = matched
    setMatched(null)
    if (card?.itemId) recordChoice({ itemId: card.itemId }).catch(() => {})
  }, [matched])

  const closeMatch = useCallback(() => setMatched(null), [])

  return { pending, matched, handleSwiped, swipe, favorite, share, chooseRoute, closeMatch }
}
