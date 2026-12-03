'use client'

import { useEffect } from 'react'
import { IconArrowRight, IconMapPin, IconStar, IconTrash } from '@tabler/icons-react'
import { Alert } from '@/components/Alert'
import { Button } from '@/components/Button'
import { EmptyState } from '@/components/EmptyState'
import { GuestNote } from '@/components/GuestNote'
import { LoadError } from '@/components/LoadError'
import { PageHeader } from '@/components/PageHeader'
import { PlaceList, PlaceListItem, PlaceListSkeleton } from '@/components/PlaceList'
import { useFavorites } from '@/context/FavoritesContext'
import { ROUTES } from '@/routes/paths'
import { placeIcon, placeTone, safeLink } from '@/utils/place'

function FavoriteItem({ favorite, onRemove }) {
  const { place } = favorite
  const name = place.name ?? 'Tempat tanpa nama'
  return (
    <PlaceListItem
      icon={placeIcon(place)}
      tone={placeTone(place)}
      title={name}
      href={safeLink(favorite.maps_url)}
      meta={
        <>
          <IconMapPin size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{place.address ?? 'Alamat belum tercatat'}</span>
        </>
      }
      action={
        <button
          type="button"
          onClick={() => onRemove(favorite)}
          aria-label={`Hapus ${name} dari favorit`}
          title="Hapus dari favorit"
          className="grid size-9 place-items-center rounded-full text-sambal transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit lg:size-[34px] lg:border-2 lg:border-kopi lg:bg-white lg:hover:bg-sambal lg:hover:text-white"
        >
          <IconTrash size={18} aria-hidden="true" />
        </button>
      }
    />
  )
}

/** Favorit dari server, dengan tombol hapus (DELETE /favorites/:id). */
export function FavoritesPage() {
  const { items, status, error, reload, remove } = useFavorites()

  // Selalu ambil data terbaru saat halaman dibuka; data lama tetap tampil selama memuat.
  useEffect(() => {
    reload()
  }, [reload])

  let content
  if (!items && status !== 'error') {
    content = <PlaceListSkeleton label="Memuat favorit..." />
  } else if (status === 'error' && !items) {
    content = <LoadError title="Favorit gagal dimuat" message={error?.message} onRetry={reload} />
  } else if (items.length === 0) {
    content = (
      <EmptyState
        variant="placeholder"
        icon={IconStar}
        description="Belum ada favorit. Tekan tombol bintang di kartu untuk menyimpan."
      >
        <Button href={ROUTES.home}>
          Cari makanan <IconArrowRight size={20} aria-hidden="true" />
        </Button>
      </EmptyState>
    )
  } else {
    content = (
      <PlaceList label="Favorit">
        {items.map((favorite) => (
          <FavoriteItem key={favorite.place.id} favorite={favorite} onRemove={remove} />
        ))}
      </PlaceList>
    )
  }

  return (
    <>
      <PageHeader icon={IconStar} title="Favorit" description="Simpanan andalan kamu" />
      <GuestNote className="mb-4">
        Kamu masuk sebagai Guest. Favorit hanya tersimpan untuk sesi ini dan hilang setelah keluar.
      </GuestNote>
      {status === 'error' && items && (
        <Alert className="mb-4">Favorit belum diperbarui: {error?.message}</Alert>
      )}
      {content}
    </>
  )
}
