'use client'

import { useState } from 'react'
import { IconInfoCircle, IconLogout, IconUser } from '@tabler/icons-react'
import { Button } from '@/components/Button'
import { Modal } from '@/components/Modal'
import { OsmAttribution } from '@/components/OsmAttribution'
import { PageHeader } from '@/components/PageHeader'
import { nicknameFor } from '@/constants/profile'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { getDisplayName } from '@/utils/user'
import { ProfileCard } from './components/ProfileCard'
import { ProfileMenu } from './components/ProfileMenu'
import { StatGrid } from './components/StatGrid'
import { useProfileStats } from './useProfileStats'

/** Profil: kartu (kiri di desktop), statistik dari GET /stats, dan menu dengan tombol Keluar. */
export function ProfilePage() {
  const { user, signOut } = useAuth()
  const toast = useToast()
  const stats = useProfileStats()
  const [loggingOut, setLoggingOut] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [about, setAbout] = useState(false)
  const name = getDisplayName(user)

  async function logout() {
    setConfirming(false)
    setLoggingOut(true)
    toast('Sampai jumpa!')
    // signOut selalu mengakhiri sesi lokal; ProtectedRoute lalu mengarahkan ke /masuk.
    await signOut()
  }

  // Guest tidak bisa masuk lagi ke akun yang sama, jadi minta konfirmasi dulu.
  const requestLogout = () => (user?.is_guest ? setConfirming(true) : logout())

  return (
    <>
      <PageHeader icon={IconUser} title="Profil" />
      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-7">
        {/* Julukan hanya tampilan: dari mood terbanyak pada tempat yang di-Like, tidak memengaruhi rekomendasi. */}
        <ProfileCard name={name} nickname={nicknameFor(stats.stats?.top_mood)} />
        <div className="mt-3.5 lg:mt-0">
          <StatGrid status={stats.status} stats={stats.stats} error={stats.error} onRetry={stats.retry} />
          <ProfileMenu onLogout={requestLogout} loggingOut={loggingOut} onAbout={() => setAbout(true)} />
        </div>
      </div>

      <Modal open={about} onClose={() => setAbout(false)} labelledBy="tentang-judul" describedBy="tentang-teks">
        <IconInfoCircle size={56} className="mx-auto mb-2 text-daun-dk" aria-hidden="true" />
        <h2 id="tentang-judul" className="text-2xl">Tentang MauMakan</h2>
        <div id="tentang-teks" className="mt-1.5 mb-5 flex flex-col gap-2 text-sm text-kopi-soft">
          <p>Rekomendasi tempat makan di DIY berdasarkan budget, mood, dan lokasimu.</p>
          <OsmAttribution className="text-sm" />
          <p className="text-xs">Data dilisensikan di bawah Open Database License (ODbL).</p>
        </div>
        <Button variant="white" fullWidth onClick={() => setAbout(false)}>
          Tutup
        </Button>
      </Modal>

      <Modal open={confirming} onClose={() => setConfirming(false)} labelledBy="keluar-judul" describedBy="keluar-teks">
        <IconLogout size={56} className="mx-auto mb-2 text-sambal" aria-hidden="true" />
        <h2 id="keluar-judul" className="text-2xl">Keluar dari Guest?</h2>
        <p id="keluar-teks" className="mt-1.5 mb-5 text-sm text-kopi-soft">
          Riwayat dan favorit Guest ini akan hilang dan tidak bisa dibuka lagi.
        </p>
        <div className="flex flex-col gap-2.5">
          <Button fullWidth onClick={logout}>
            Ya, keluar
          </Button>
          <Button variant="white" fullWidth onClick={() => setConfirming(false)}>
            Batal
          </Button>
        </div>
      </Modal>
    </>
  )
}
