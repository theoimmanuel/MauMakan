'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  IconCash,
  IconDice5,
  IconLoader2,
  IconMap2,
  IconMapPin,
  IconMessageCircle,
  IconMoodTongue,
  IconPepper,
  IconSearch,
  IconToolsKitchen2,
  IconWallet,
} from '@tabler/icons-react'
import { Alert } from '@/components/Alert'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/Button'
import { Chip } from '@/components/Chip'
import { Kbd } from '@/components/Kbd'
import { MealTimeBadge } from '@/components/MealTimeBadge'
import { Slider } from '@/components/Slider'
import { BUDGET, FOOD_TYPES, MOODS, QUERY_TEXT_MAX_LENGTH, RADIUS_KM } from '@/constants/preferences'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { resultPath } from '@/routes/paths'
import { cn } from '@/utils/cn'
import { formatBudget } from '@/utils/format'
import { getDisplayName } from '@/utils/user'
import { LocationPicker } from './components/LocationPicker'
import { PreferenceSection } from './components/PreferenceSection'
import { QueryTextField } from './components/QueryTextField'
import { useGeolocation } from './useGeolocation'
import { usePreferences } from './usePreferences'

/**
 * Home: budget, tipe makanan, mood, teks bebas, dan lokasi, lalu dikirim ke POST /sessions.
 * Slider budget/radius hanya dikirim bila disentuh (selain itu null, agar angka di teks bebas dipakai).
 */
export function PreferencesPage() {
  const router = useRouter()
  const toast = useToast()
  const { user } = useAuth()
  const name = getDisplayName(user)
  const { preferences, update, toggleMood, toggleFoodType, errors, serverError, pending, submit } = usePreferences()
  const gps = useGeolocation()
  const [moodShake, setMoodShake] = useState(false)

  async function handleLocate() {
    const coordinates = await gps.locate()
    if (coordinates) {
      update({ coordinates })
      toast('Lokasi ditemukan')
    }
  }

  async function handleSubmit(mode) {
    if (mode === 'search' && !preferences.moods.length && !preferences.queryText.trim()) {
      toast('Pilih minimal satu mood atau ceritain maumu dulu')
      setMoodShake(true)
    }
    const sessionId = await submit(mode)
    if (sessionId) router.push(resultPath(sessionId, mode))
  }

  const resetButton = (onClick, label) => (
    <button
      type="button"
      onClick={onClick}
      className="rounded-sm text-[11px] font-bold text-kopi-soft underline underline-offset-2 hover:text-kopi focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit lg:text-xs"
    >
      {label}
    </button>
  )

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col pb-2 lg:gap-[18px] lg:pb-6">
      {/* Mobile: sapaan + avatar + badge waktu makan. Desktop: judul di tengah (badge ada di TopBar). */}
      <header className="mt-1 mb-2.5 flex items-center justify-between lg:mt-0 lg:mb-1 lg:block lg:text-center">
        <div>
          <h1 className="text-2xl leading-[1.15] lg:text-4xl lg:leading-[1.1]">
            Hai <span className="lg:text-sambal">{name}</span>
            <span className="lg:hidden">
              <br />
              lagi laper apa?
            </span>
            <span className="hidden lg:inline">, lagi laper apa?</span>
          </h1>
          <p className="hidden text-sm text-kopi-soft lg:block">Atur preferensimu, lalu biar kami yang pilihin.</p>
        </div>
        <Avatar name={name} className="lg:hidden" />
      </header>
      <MealTimeBadge prefix="Terdeteksi: waktu" className="mb-4 self-start lg:hidden" />

      <div className="flex flex-col gap-3 lg:gap-[18px]">
        <PreferenceSection id="pref-budget" icon={IconWallet} title="Budget" hint="per porsi" deco={IconCash} tone="kunyit">
          <div className="flex items-baseline justify-between gap-3">
            <p
              className={cn('font-display text-[22px] font-semibold lg:text-[34px]', preferences.budgetTouched ? 'text-sambal' : 'text-kopi-soft')}
              aria-hidden="true"
            >
              {preferences.budgetTouched ? formatBudget(preferences.budget, BUDGET.max) : 'Bebas'}
            </p>
            {preferences.budgetTouched
              ? resetButton(() => update({ budget: BUDGET.default, budgetTouched: false }), 'Bebaskan budget')
              : <span className="text-[11px] font-semibold text-kopi-soft lg:text-xs">geser untuk membatasi</span>}
          </div>
          <Slider
            aria-label="Budget per porsi"
            aria-valuetext={preferences.budgetTouched ? formatBudget(preferences.budget, BUDGET.max) : 'Bebas, belum diatur'}
            min={BUDGET.min}
            max={BUDGET.max}
            step={BUDGET.step}
            value={preferences.budget}
            onChange={(event) => update({ budget: Number(event.target.value), budgetTouched: true })}
            minLabel={`Rp ${BUDGET.min / 1000}rb`}
            maxLabel={`Rp ${BUDGET.max / 1000}rb+`}
          />
        </PreferenceSection>

        <PreferenceSection id="pref-tipe" icon={IconToolsKitchen2} title="Tipe makanan" hint="opsional, pilih satu" deco={IconToolsKitchen2}>
          <div role="group" aria-labelledby="pref-tipe" className="flex flex-wrap gap-2 lg:gap-2.5">
            {FOOD_TYPES.map((type) => (
              <Chip
                key={type.value}
                variant="type"
                selected={preferences.foodType === type.value}
                onClick={() => toggleFoodType(type.value)}
              >
                {type.label}
              </Chip>
            ))}
          </div>
        </PreferenceSection>

        <PreferenceSection id="pref-mood" icon={IconMoodTongue} title="Lagi mood apa?" hint="bisa lebih dari satu" deco={IconPepper}>
          <div
            role="group"
            aria-labelledby="pref-mood"
            aria-describedby={errors.moods ? 'mood-pesan' : undefined}
            onAnimationEnd={(event) => event.target === event.currentTarget && setMoodShake(false)}
            className={cn('flex flex-wrap gap-2 lg:gap-2.5', moodShake && 'animate-wiggle')}
          >
            {MOODS.map((mood) => (
              <Chip
                key={mood.value}
                variant="mood"
                selected={preferences.moods.includes(mood.value)}
                onClick={() => toggleMood(mood.value)}
              >
                {mood.label}
              </Chip>
            ))}
          </div>
          {errors.moods && (
            <p id="mood-pesan" role="alert" className="mt-2 text-[11px] font-semibold text-sambal-dk lg:text-xs">
              {errors.moods}
            </p>
          )}
        </PreferenceSection>

        <PreferenceSection
          id="pref-teks"
          icon={IconMessageCircle}
          title="Ceritain maunya apa"
          hint={`opsional, maks. ${QUERY_TEXT_MAX_LENGTH} karakter`}
          deco={IconMessageCircle}
        >
          <QueryTextField
            value={preferences.queryText}
            error={errors.queryText}
            onChange={(queryText) => update({ queryText })}
          />
        </PreferenceSection>

        <PreferenceSection
          id="pref-lokasi"
          icon={IconMapPin}
          title="Lokasi"
          hint={
            preferences.radiusTouched ? (
              <>
                radius <b>{preferences.radiusKm} km</b>{' '}
                {resetButton(() => update({ radiusKm: RADIUS_KM.default, radiusTouched: false }), 'otomatis')}
              </>
            ) : (
              'radius otomatis'
            )
          }
          deco={IconMap2}
          tone="daun"
        >
          <LocationPicker
            locationText={preferences.locationText}
            coordinates={preferences.coordinates}
            radiusKm={preferences.radiusKm}
            radiusTouched={preferences.radiusTouched}
            error={errors.location}
            gps={gps}
            onTextChange={(locationText) => {
              gps.reset()
              update({ locationText, coordinates: null })
            }}
            onLocate={handleLocate}
            onRadiusChange={(radiusKm) => update({ radiusKm, radiusTouched: true })}
          />
        </PreferenceSection>
      </div>

      {serverError && <Alert className="mt-3 lg:mt-0">{serverError}</Alert>}

      <div className="mt-1.5 flex flex-col gap-2.5 pb-2 lg:mt-1.5 lg:items-center lg:gap-4 lg:pb-0">
        <div className="flex w-full flex-col gap-2.5 lg:gap-3">
          <Button fullWidth disabled={Boolean(pending)} onClick={() => handleSubmit('search')} className="lg:py-4 lg:text-[19px]">
            {pending === 'search' ? 'Menyimpan...' : 'Cari rekomendasi'}
            {pending === 'search' ? (
              <IconLoader2 size={20} className="animate-spin" aria-hidden="true" />
            ) : (
              <IconSearch size={20} aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="ghost"
            fullWidth
            disabled={Boolean(pending)}
            onClick={() => handleSubmit('surprise')}
            className="lg:py-4 lg:text-[19px]"
          >
            {pending === 'surprise' ? (
              <IconLoader2 size={20} className="animate-spin" aria-hidden="true" />
            ) : (
              <IconDice5 size={20} aria-hidden="true" />
            )}
            Surprise me!
          </Button>
        </div>
        <p className="hidden items-center gap-4 rounded-pill border-[2.5px] border-kopi bg-white px-[22px] py-[9px] text-sm font-semibold shadow-hard-sm lg:flex">
          <b>Shortcut:</b>
          <span><Kbd>←</Kbd> skip</span>
          <span><Kbd>→</Kbd> cocok</span>
          <span><Kbd>F</Kbd> favorit</span>
        </p>
      </div>
    </div>
  )
}
