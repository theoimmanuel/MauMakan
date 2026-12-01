'use client'

import { IconCheck, IconCurrentLocation, IconLoader2 } from '@tabler/icons-react'
import { Input } from '@/components/Input'
import { Slider } from '@/components/Slider'
import { LOCATION_MAX_LENGTH, RADIUS_KM } from '@/constants/preferences'
import { cn } from '@/utils/cn'

export const GPS_LABEL = 'Lokasimu saat ini (GPS)'

const gpsIcons = { idle: IconCurrentLocation, error: IconCurrentLocation, loading: IconLoader2, success: IconCheck }

/**
 * Kolom lokasi (teks → `location_text`, diubah backend menjadi koordinat) + tombol GPS + slider radius.
 * Radius yang belum disentuh dikirim null (backend memakai angka di teks bebas atau bawaan 3 km).
 */
export function LocationPicker({ locationText, coordinates, radiusKm, radiusTouched, error, gps, onTextChange, onLocate, onRadiusChange }) {
  const GpsIcon = gpsIcons[gps.status]
  // Hasil GPS terakhir lebih informatif daripada pesan validasi "lokasi kosong".
  const message = gps.status === 'error' ? gps.error : error
  const usingGps = Boolean(coordinates)

  return (
    <>
      <div className="flex gap-2">
        <Input
          variant="soft"
          className="min-w-0 flex-1"
          id="lokasi"
          name="lokasi"
          aria-label="Lokasi"
          placeholder="Mis. UGM, Malioboro, Godean"
          autoComplete="street-address"
          maxLength={LOCATION_MAX_LENGTH}
          value={usingGps ? GPS_LABEL : locationText}
          onChange={(event) => onTextChange(event.target.value)}
          onFocus={(event) => usingGps && event.target.select()}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? 'lokasi-pesan' : undefined}
          inputClassName={cn(error && 'border-sambal', usingGps && 'font-semibold text-daun-dk')}
        />
        <button
          type="button"
          onClick={onLocate}
          disabled={gps.status === 'loading'}
          aria-label={gps.status === 'loading' ? 'Mencari lokasimu' : 'Pakai lokasi saat ini (GPS)'}
          className={cn(
            'flex shrink-0 items-center gap-1.5 rounded-md border-2 border-kopi bg-kunyit px-3 text-xs font-bold whitespace-nowrap lg:px-3.5 lg:text-[13px]',
            'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit-lt disabled:cursor-wait',
            gps.status === 'loading' && 'animate-blink',
          )}
        >
          <GpsIcon size={15} aria-hidden="true" className={gps.status === 'loading' ? 'animate-spin' : undefined} />
          {gps.status === 'loading' ? 'Cari...' : 'GPS'}
        </button>
      </div>
      {message && (
        <p id="lokasi-pesan" role="alert" className="mt-1.5 text-[11px] font-semibold text-sambal-dk lg:text-xs">
          {message}
        </p>
      )}
      <Slider
        aria-label="Radius pencarian"
        aria-valuetext={radiusTouched ? `${radiusKm} km` : 'Otomatis, belum diatur'}
        min={RADIUS_KM.min}
        max={RADIUS_KM.max}
        step={RADIUS_KM.step}
        value={radiusKm}
        onChange={(event) => onRadiusChange(Number(event.target.value))}
        minLabel={`${RADIUS_KM.min} km`}
        maxLabel={`${RADIUS_KM.max} km`}
      />
    </>
  )
}
