'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '@/context/ToastContext'
import { listFavorites, removeFavorite } from '@/services/favoriteApi'

const FavoritesContext = createContext(null)
const idOf = (favorite) => favorite.place?.id

/**
 * Daftar favorit milik pengguna, dipakai bersama oleh badge navigasi, halaman Favorit,
 * dan tombol Simpan di kartu hasil. Dimuat sekali saat masuk; halaman Favorit memuat ulang.
 *
 * Item: { place, maps_url, created_at } (GET /favorites). status: 'loading' | 'ready' | 'error'.
 * `items` tetap berisi data lama selama memuat ulang (null = belum pernah berhasil dimuat).
 */
export function FavoritesProvider({ children }) {
  const toast = useToast()
  const [state, setState] = useState({ items: null, status: 'loading', error: null, version: 0 })
  // Tempat yang dihapus di tab ini. Dibuang dari hasil GET yang mungkin berangkat sebelum DELETE selesai.
  const removed = useRef(new Set())

  useEffect(() => {
    if (state.status !== 'loading') return undefined
    const controller = new AbortController()
    listFavorites({ signal: controller.signal })
      .then((favorites) => {
        const items = favorites.filter((item) => !removed.current.has(idOf(item)))
        setState((current) => ({ ...current, items, status: 'ready', error: null }))
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState((current) => ({ ...current, status: 'error', error }))
      })
    return () => controller.abort()
  }, [state.status, state.version])

  /** Muat ulang dari server (mis. saat membuka halaman Favorit). */
  const reload = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading', error: null, version: current.version + 1 }))
  }, [])

  /** Dipanggil setelah POST /favorites berhasil (dengan kartu hasil), agar badge langsung bertambah. */
  const added = useCallback((card) => {
    removed.current.delete(card.placeId)
    setState((current) => {
      // GET yang sedang berjalan mungkin berangkat sebelum POST: ulangi agar tempat baru ikut terbaca.
      if (current.status === 'loading') return { ...current, version: current.version + 1 }
      if (!current.items) return current
      if (current.items.some((item) => idOf(item) === card.placeId)) return current
      const item = {
        place: {
          id: card.placeId,
          name: card.placeName,
          address: card.address,
          category: card.category,
          food_types: card.foodType ? [card.foodType] : [],
        },
        maps_url: card.mapsUrl,
        created_at: new Date().toISOString(),
      }
      return { ...current, items: [item, ...current.items] }
    })
  }, [])

  /** Hapus favorit: langsung hilang dari tampilan, dikembalikan bila server gagal. */
  const remove = useCallback(
    async (favorite) => {
      const id = idOf(favorite)
      const position = state.items?.findIndex((item) => idOf(item) === id) ?? -1
      removed.current.add(id)
      setState((current) => ({
        ...current,
        items: current.items?.filter((item) => idOf(item) !== id) ?? null,
      }))
      try {
        await removeFavorite(id)
        toast(`${favorite.place?.name ?? 'Tempat'} dihapus dari favorit`)
      } catch (error) {
        removed.current.delete(id)
        setState((current) => {
          if (!current.items || current.items.some((item) => idOf(item) === id)) return current
          const items = [...current.items]
          items.splice(position < 0 ? 0 : Math.min(position, items.length), 0, favorite)
          return { ...current, items }
        })
        toast(`Gagal menghapus favorit: ${error.message}`)
      }
    },
    [state.items, toast],
  )

  const value = useMemo(
    () => ({
      items: state.items,
      status: state.status,
      error: state.error,
      count: state.items?.length ?? 0,
      reload,
      added,
      remove,
    }),
    [state.items, state.status, state.error, reload, added, remove],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
  const context = useContext(FavoritesContext)
  if (!context) throw new Error('useFavorites harus dipakai di dalam FavoritesProvider.')
  return context
}
