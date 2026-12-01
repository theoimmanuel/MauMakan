'use client'

import { useState } from 'react'
import { IconArrowRight, IconLoader2 } from '@tabler/icons-react'
import { Alert } from '@/components/Alert'
import { Logo } from '@/components/Logo'
import { Tabs } from '@/components/Tabs'
import { useAuth } from '@/context/AuthContext'
import { AuthForm } from './components/AuthForm'
import { AuthHero } from './components/AuthHero'
import { useAuthForm } from './useAuthForm'

const ID = 'auth'
const TABS = [
  { value: 'login', label: 'Masuk' },
  { value: 'register', label: 'Daftar' },
]

/** Halaman masuk/daftar: dua kolom di desktop, satu kolom dengan logo di mobile. */
export function AuthPage() {
  const { error: restoreError, reason } = useAuth()
  const { pending, serverError, submit, clearServerError } = useAuthForm()
  const [mode, setMode] = useState('login')
  const [dismissedNotice, setDismissedNotice] = useState(false)

  // Pesan dari luar form (sesi kedaluwarsa / gagal memulihkan sesi) disembunyikan setelah pengguna berinteraksi.
  const notice = dismissedNotice
    ? null
    : reason === 'expired'
      ? { tone: 'info', text: 'Sesi kamu sudah berakhir. Silakan masuk lagi.' }
      : restoreError
        ? { tone: 'error', text: restoreError }
        : null

  function handleInteraction() {
    clearServerError()
    setDismissedNotice(true)
  }

  return (
    <div className="flex min-h-dvh">
      <AuthHero className="hidden lg:flex" />

      <div className="flex flex-1 justify-center lg:items-center lg:p-10">
        <div className="flex min-h-dvh w-full max-w-md flex-col px-5 pt-6 pb-6 lg:min-h-0 lg:max-w-[420px] lg:p-0">
          <header className="lg:hidden">
            <h1 className="mt-1.5 mb-1">
              <Logo stacked iconClassName="size-[46px] rounded-[14px]" textClassName="text-[26px]" />
            </h1>
            <p className="mb-[18px] text-[13px] text-kopi-soft">Masuk dulu biar rekomendasinya makin nyambung</p>
          </header>
          <header className="hidden lg:block">
            <h2 className="mb-1 text-[32px]">Halo, lapar ya?</h2>
            <p className="text-sm text-kopi-soft">Masuk dulu biar rekomendasinya makin nyambung.</p>
          </header>

          <Tabs
            label="Masuk atau daftar"
            idPrefix={ID}
            tabs={TABS}
            value={mode}
            onChange={(next) => {
              setMode(next)
              handleInteraction()
            }}
            className="mb-[18px] lg:my-[22px]"
          />

          {(serverError || notice) && (
            <Alert tone={serverError ? 'error' : notice.tone} className="mb-3.5">
              {serverError || notice.text}
            </Alert>
          )}

          {TABS.map((tab) => (
            <div
              key={tab.value}
              id={`${ID}-panel-${tab.value}`}
              role="tabpanel"
              aria-labelledby={`${ID}-tab-${tab.value}`}
              hidden={mode !== tab.value}
              className="animate-pop"
            >
              <AuthForm
                mode={tab.value}
                idPrefix={ID}
                pending={pending === tab.value}
                disabled={Boolean(pending)}
                onSubmit={submit}
                onChange={handleInteraction}
              />
            </div>
          ))}

          <div className="mt-auto pt-[18px] lg:mt-0 lg:pt-0">
            <div
              aria-hidden="true"
              className="my-[18px] flex items-center gap-2.5 text-xs font-bold text-kopi-soft before:flex-1 before:border-t-2 before:border-dashed before:border-krim-dk after:flex-1 after:border-t-2 after:border-dashed after:border-krim-dk lg:mt-[22px] lg:mb-4 lg:gap-3"
            >
              ATAU
            </div>
            <button
              type="button"
              disabled={Boolean(pending)}
              onClick={() => {
                setDismissedNotice(true)
                submit('guest')
              }}
              className="mx-auto flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-semibold underline underline-offset-[3px] hover:text-sambal focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-kunyit disabled:cursor-not-allowed disabled:opacity-60 lg:text-sm"
            >
              {pending === 'guest' ? 'Memproses...' : 'Lanjut tanpa akun (Guest)'}
              {pending === 'guest' ? (
                <IconLoader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <IconArrowRight size={16} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
