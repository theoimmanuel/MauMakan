'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DECK_SIZE } from '@/constants/places'
import { getMoreRecommendations, getRecommendations, getSurprise } from '@/services/recommendationApi'
import { itemToCard, resultFromResponse } from './cardModel'

const CACHE_PREFIX = 'maumakan.hasil.'
// Jeda singkat setelah respons datang agar bar progres sempat penuh sebelum kartu muncul.
const FINISH_DELAY_MS = 400

function readCache(sessionId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CACHE_PREFIX + sessionId) ?? 'null')
    if (!saved || !Array.isArray(saved.cards) || !Array.isArray(saved.extra) || !Number.isInteger(saved.index)) return null
    return {
      cards: saved.cards,
      extra: saved.extra,
      index: saved.index,
      exhausted: Boolean(saved.exhausted),
      relaxed: Boolean(saved.relaxed),
      understood: saved.understood ?? null,
    }
  } catch {
    return null
  }
}

function writeCache(sessionId, { cards, extra, index, exhausted = false, relaxed = false, understood = null }) {
  try {
    sessionStorage.setItem(CACHE_PREFIX + sessionId, JSON.stringify({ cards, extra, index, exhausted, relaxed, understood }))
  } catch {
    // Penyimpanan penuh/diblokir: hasil tetap tampil, hanya tidak bertahan saat dimuat ulang.
  }
}

const EMPTY = { status: 'loading', error: null, cards: [], extra: [], index: 0, exhausted: false, relaxed: false, understood: null, fresh: false }

function initialState(sessionId) {
  const cached = sessionId ? readCache(sessionId) : null
  return cached ? { ...EMPTY, status: 'ready', ...cached } : EMPTY
}

/**
 * Kartu rekomendasi untuk satu sesi.
 * status: 'loading' (menunggu server) | 'finishing' (respons datang, bar dipenuhkan) | 'ready' | 'error'
 * Hasil dan posisi kartu disimpan per sesi di sessionStorage. Urutan dan skor selalu dari server.
 * search  : deck = Top 5, `extra` = alternatif 6–10; setelah itu POST /recommendations/more.
 * surprise: deck = satu kartu; "Acak lagi" memanggil POST /recommendations/surprise lagi.
 * `exhausted` = server bilang tidak ada lagi. `fresh` = hasil baru dari server (bukan dari cache).
 */
export function useRecommendations(sessionId, mode) {
  const [state, setState] = useState(() => initialState(sessionId))

  useEffect(() => {
    if (state.status !== 'loading' || !sessionId) return undefined
    const controller = new AbortController()
    const request = mode === 'surprise' ? getSurprise : getRecommendations
    request(sessionId, { signal: controller.signal })
      .then((data) => {
        const result = resultFromResponse(data, mode)
        writeCache(sessionId, { ...result, index: 0 })
        setState({ ...EMPTY, ...result, status: 'finishing', fresh: true })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState((current) => ({ ...current, status: 'error', error }))
      })
    return () => controller.abort()
  }, [state.status, sessionId, mode])

  // Respons sudah datang: beri waktu bar progres penuh, lalu tampilkan kartu.
  useEffect(() => {
    if (state.status !== 'finishing') return undefined
    const timer = setTimeout(() => setState((current) => ({ ...current, status: 'ready' })), FINISH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [state.status])

  const retry = useCallback(() => setState(EMPTY), [])

  const move = useCallback(
    (step) => {
      setState((current) => {
        const next = { ...current, index: Math.min(Math.max(0, current.index + step), current.cards.length) }
        writeCache(sessionId, next)
        return next
      })
    },
    [sessionId],
  )
  /** Pindah ke kartu berikutnya; posisi ikut disimpan. */
  const advance = useCallback(() => move(1), [move])
  /** Kembali satu kartu (mis. Like/Skip gagal disimpan ke server). */
  const goBack = useCallback(() => move(-1), [move])

  // Muat lanjutan: 'idle' | 'loading' | 'error' (pesan di more.error).
  const [more, setMore] = useState({ status: 'idle', error: null })
  const loadingMore = useRef(false)

  /**
   * Setelah kartu terakhir. search: alternatif dari respons pertama dulu, lalu POST /recommendations/more
   * (item berikutnya dari daftar tersimpan; kosong = "Udah semua!"). surprise: satu tempat acak lagi.
   */
  const loadMore = useCallback(async () => {
    if (loadingMore.current || !sessionId) return
    const replace = (cards) => (current) => {
      const next = cards.length
        ? { ...current, cards, index: 0, exhausted: false }
        : { ...current, exhausted: true }
      writeCache(sessionId, next)
      return next
    }
    if (mode !== 'surprise' && state.extra.length) {
      setState((current) => {
        const next = { ...current, cards: current.extra.slice(0, DECK_SIZE), extra: current.extra.slice(DECK_SIZE), index: 0 }
        writeCache(sessionId, next)
        return next
      })
      return
    }
    loadingMore.current = true
    setMore({ status: 'loading', error: null })
    try {
      if (mode === 'surprise') {
        const data = await getSurprise(sessionId)
        setState(replace(data?.item ? [itemToCard(data.item)] : []))
      } else {
        const data = await getMoreRecommendations(sessionId)
        setState(replace((data?.items ?? []).map(itemToCard)))
      }
      setMore({ status: 'idle', error: null })
    } catch (error) {
      // Surprise: 404 = tidak ada tempat lain lagi di sekitar.
      if (mode === 'surprise' && error.status === 404) {
        setState(replace([]))
        setMore({ status: 'idle', error: null })
      } else {
        setMore({ status: 'error', error })
      }
    } finally {
      loadingMore.current = false
    }
  }, [mode, sessionId, state.extra.length])

  return { ...state, retry, advance, goBack, loadMore, more }
}
