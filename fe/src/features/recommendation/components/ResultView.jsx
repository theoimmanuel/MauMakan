'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  IconAdjustments,
  IconArrowLeft,
  IconArrowsShuffle,
  IconDice5,
  IconMapPinOff,
  IconMoodEmpty,
  IconPlugConnectedX,
  IconRefresh,
} from '@tabler/icons-react'
import { Alert } from '@/components/Alert'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { OsmAttribution } from '@/components/OsmAttribution'
import { DESKTOP_QUERY } from '@/constants/layout'
import { useHideBottomNav } from '@/context/NavContext'
import { useToast } from '@/context/ToastContext'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { ROUTES } from '@/routes/paths'
import { relaxedNotice, understoodSummary } from '../cardModel'
import { useCardActions } from '../useCardActions'
import { useRecommendations } from '../useRecommendations'
import { CardActions } from './CardActions'
import { LoadingState } from './LoadingState'
import { MatchModal } from './MatchModal'
import { ProgressDots } from './ProgressDots'
import { ResultStage } from './ResultStage'
import { SwipeDeck } from './SwipeDeck'
import { UpNextPanel } from './UpNextPanel'

const DECK_AREA = 'lg:mx-auto lg:h-[clamp(380px,56vh,500px)] lg:w-full lg:max-w-[460px] lg:flex-none'

/** Loading → kartu hasil (atau keadaan gagal/kosong/selesai) untuk satu sesi preferensi. */
export function ResultView({ sessionId, mode }) {
  const {
    status, error, cards, extra, exhausted, index, relaxed, understood, fresh, retry, advance, goBack, loadMore, more,
  } = useRecommendations(sessionId, mode)
  const deckRef = useRef(null)
  const toast = useToast()
  const loading = status === 'loading' || status === 'finishing'
  const current = status === 'ready' ? cards[index] : undefined
  useHideBottomNav(loading)

  // Backend melonggarkan radius/budget agar ada hasil: beri tahu sekali saat hasil baru tampil.
  const notice = status === 'ready' && fresh ? relaxedNotice(relaxed) : null
  useEffect(() => {
    if (notice) toast(notice)
  }, [notice, toast])

  const actions = useCardActions({ deckRef, current, advance, goBack })
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  // Shortcut desktop: ← skip, → cocok, F favorit. Esc menutup modal (ditangani Modal).
  useKeyboardShortcuts(
    { ArrowLeft: () => actions.swipe(-1), ArrowRight: () => actions.swipe(1), f: actions.favorite },
    { enabled: Boolean(isDesktop && current && !actions.matched) },
  )

  function handleAction(key) {
    if (key === 'skip') actions.swipe(-1)
    else if (key === 'like') actions.swipe(1)
    else if (key === 'favorite') actions.favorite()
    else if (key === 'share') actions.share()
  }

  const retryButtons = (
    <>
      <Button onClick={retry}>
        <IconRefresh size={20} aria-hidden="true" /> Coba lagi
      </Button>
      <Button href={ROUTES.home} variant="white">
        Ubah lokasi
      </Button>
    </>
  )

  let content
  if (loading) {
    content = <LoadingState done={status === 'finishing'} />
  } else if (status === 'error') {
    content = (
      <EmptyState
        icon={IconPlugConnectedX}
        title="Gagal memuat rekomendasi"
        description={error?.message ?? 'Terjadi kesalahan. Silakan coba lagi.'}
        className="flex-1 justify-center"
      >
        {retryButtons}
      </EmptyState>
    )
  } else if (!cards.length) {
    content = (
      <EmptyState
        icon={IconMapPinOff}
        title="Belum ada tempat di sekitar situ"
        description="Coba perbesar radius atau pilih lokasi lain."
        className="flex-1 justify-center"
      >
        {retryButtons}
      </EmptyState>
    )
  } else {
    const finished = index >= cards.length
    const surprise = mode === 'surprise'
    // search: alternatif dari respons pertama, lalu /recommendations/more sampai server bilang habis.
    const canLoadMore = extra.length > 0 || !exhausted
    const summary = surprise ? null : understoodSummary(understood)
    content = (
      <div className="flex w-full flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-[1fr_260px] lg:items-start lg:gap-7">
        <section aria-label="Rekomendasi buat kamu" className="flex flex-1 flex-col">
          <header className="mt-1 mb-3 flex items-center justify-between lg:mx-auto lg:mt-0 lg:mb-4 lg:w-full lg:max-w-[460px]">
            <Link
              href={ROUTES.home}
              aria-label="Kembali ke preferensi"
              className="grid size-10 place-items-center rounded-full border-[2.5px] border-kopi bg-white shadow-hard-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit lg:hidden"
            >
              <IconArrowLeft size={18} aria-hidden="true" />
            </Link>
            <h1 className="hidden font-display text-lg lg:block">Rekomendasi buat kamu</h1>
            <ProgressDots total={cards.length} index={index} />
            <span className="font-display font-semibold lg:hidden" aria-hidden="true">
              {Math.min(index + 1, cards.length)}/{cards.length}
            </span>
          </header>
          {summary && (
            <p className="-mt-1 mb-2.5 text-center text-xs font-semibold text-kopi-soft lg:mx-auto lg:mb-3 lg:w-full lg:max-w-[460px] lg:text-[13px]">
              Terbaca: {summary}
            </p>
          )}

          {finished ? (
            <div className={`flex flex-1 items-center justify-center lg:rounded-[30px] lg:border-[3px] lg:border-kopi lg:bg-white lg:p-[30px] lg:shadow-block-lg ${DECK_AREA}`}>
              <EmptyState
                icon={IconMoodEmpty}
                title="Udah semua!"
                description={
                  surprise
                    ? canLoadMore
                      ? 'Belum sreg? Acak lagi atau isi preferensi biar lebih pas.'
                      : 'Semua tempat di sekitar sudah keluar. Coba isi preferensi.'
                    : canLoadMore
                      ? 'Belum ada yang pas? Lihat alternatif berikutnya atau ubah preferensi.'
                      : 'Semua pilihan di sekitar sudah kamu lihat. Coba ubah preferensi.'
                }
                className="animate-pop"
              >
                {more.status === 'error' && (
                  <Alert className="w-full text-left">
                    {surprise ? 'Gagal mengacak' : 'Alternatif gagal dimuat'}: {more.error?.message}
                  </Alert>
                )}
                {canLoadMore && (
                  <Button onClick={loadMore} disabled={more.status === 'loading'}>
                    {surprise ? <IconDice5 size={20} aria-hidden="true" /> : <IconArrowsShuffle size={20} aria-hidden="true" />}
                    {more.status === 'loading' ? 'Memuat...' : surprise ? 'Acak lagi' : 'Lihat alternatif'}
                  </Button>
                )}
                <Button href={ROUTES.home} variant="white">
                  <IconAdjustments size={20} aria-hidden="true" /> Ubah preferensi
                </Button>
              </EmptyState>
            </div>
          ) : (
            <>
              <SwipeDeck
                ref={deckRef}
                cards={cards}
                index={index}
                onSwiped={actions.handleSwiped}
                disabled={Boolean(actions.pending)}
                className={`min-h-[400px] flex-1 ${DECK_AREA}`}
              />
              <CardActions
                pending={actions.pending}
                onAction={handleAction}
                className="mt-[18px] mb-1.5 lg:mt-[22px] lg:mb-0"
              />
              <p className="text-center text-[11px] font-semibold text-kopi-soft lg:hidden">
                Geser kartu ke kanan = cocok, ke kiri = skip
              </p>
            </>
          )}
          <OsmAttribution className="mt-1.5 text-center lg:hidden" />
        </section>
        <UpNextPanel cards={cards} index={index} className="hidden lg:block" />
      </div>
    )
  }

  return (
    <ResultStage>
      {content}
      <MatchModal card={actions.matched} onClose={actions.closeMatch} onRoute={actions.chooseRoute} />
    </ResultStage>
  )
}
