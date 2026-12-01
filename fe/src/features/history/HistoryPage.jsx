'use client'

import { IconArrowRight, IconClock, IconHeart, IconHistory, IconMapPinCheck, IconToolsKitchen2, IconX } from '@tabler/icons-react'
import { Alert } from '@/components/Alert'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { GuestNote } from '@/components/GuestNote'
import { LoadError } from '@/components/LoadError'
import { PageHeader } from '@/components/PageHeader'
import { PlaceList, PlaceListItem, PlaceListSkeleton } from '@/components/PlaceList'
import { Tag } from '@/components/Tag'
import { ROUTES } from '@/routes/paths'
import { formatWhen } from '@/utils/format'
import { safeLink } from '@/utils/place'
import { historyKey, useHistory } from './useHistory'

/** Tampilan per aksi di linimasa GET /history. */
const ACTIONS = {
  chosen: { label: 'Rute dibuka', icon: IconMapPinCheck, tone: 'bg-kunyit', tag: 'accent' },
  like: { label: 'Dipilih', icon: IconHeart, tone: 'bg-daun-lt', tag: 'type' },
  skip: { label: 'Skip', icon: IconX, tone: 'bg-krim-dk', tag: 'neutral' },
}

function HistoryItem({ item }) {
  const action = ACTIONS[item.action] ?? ACTIONS.like
  const when = formatWhen(item.created_at)
  return (
    <PlaceListItem
      icon={action.icon}
      tone={action.tone}
      title={item.place?.name ?? 'Tempat tanpa nama'}
      href={safeLink(item.maps_url)}
      meta={
        <>
          <IconClock size={14} className="shrink-0" aria-hidden="true" />
          <time dateTime={item.created_at} className="shrink-0">
            {when}
          </time>
          {item.place?.address && <span className="truncate">· {item.place.address}</span>}
        </>
      }
      action={<Tag variant={action.tag}>{action.label}</Tag>}
    />
  )
}

/**
 * Riwayat dari server, terbaru dulu. "Dipilih" = Like (geser kanan, sama dengan statistik Profil),
 * "Rute dibuka" = tempat yang rutenya dibuka (POST /history).
 */
export function HistoryPage() {
  const { status, items, hasMore, error, moreError, reload, loadMore } = useHistory()

  let content
  if (status === 'loading' && items.length === 0) {
    content = <PlaceListSkeleton label="Memuat riwayat..." />
  } else if (status === 'error') {
    content = <LoadError title="Riwayat gagal dimuat" message={error?.message} onRetry={reload} />
  } else if (items.length === 0) {
    content = (
      <EmptyState
        variant="placeholder"
        icon={IconToolsKitchen2}
        description="Belum ada riwayat. Geser kartu ke kanan untuk memilih makanan."
      >
        <Button href={ROUTES.home}>
          Cari makanan <IconArrowRight size={20} aria-hidden="true" />
        </Button>
      </EmptyState>
    )
  } else {
    content = (
      <>
        <PlaceList label="Riwayat">
          {items.map((item) => (
            <HistoryItem key={historyKey(item)} item={item} />
          ))}
        </PlaceList>
        {moreError && <Alert className="mt-4">Gagal memuat riwayat berikutnya: {moreError.message}</Alert>}
        {hasMore && (
          <Button
            variant="white"
            size="sm"
            className="mt-4 self-center"
            disabled={status === 'loading-more'}
            onClick={loadMore}
          >
            {status === 'loading-more' ? 'Memuat...' : 'Muat lagi'}
          </Button>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader icon={IconHistory} title="Riwayat" description="Makanan yang kamu pilih, lewati, dan buka rutenya" />
      <GuestNote className="mb-4">
        Kamu masuk sebagai Guest. Riwayat hanya berlaku untuk sesi ini dan hilang setelah keluar.
      </GuestNote>
      {content}
    </>
  )
}
