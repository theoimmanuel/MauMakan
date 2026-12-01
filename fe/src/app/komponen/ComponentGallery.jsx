'use client'

import { useState } from 'react'
import {
  IconArrowRight,
  IconBrandGoogle,
  IconArrowsShuffle,
  IconDice5,
  IconMoodEmpty,
  IconRoute,
  IconSearch,
  IconSoup,
  IconSparkles,
  IconStar,
  IconWallet,
} from '@tabler/icons-react'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/Button'
import { Card } from '@/components/Card'
import { Chip } from '@/components/Chip'
import { EmptyState } from '@/components/EmptyState'
import { Input } from '@/components/Input'
import { Modal } from '@/components/Modal'
import { ProgressBar } from '@/components/ProgressBar'
import { Slider } from '@/components/Slider'
import { Tabs } from '@/components/Tabs'
import { Tag } from '@/components/Tag'
import { useToast } from '@/context/ToastContext'
import { MOCK_ITEMS } from '@/data/mockFoods'
import { itemToCard } from '@/features/recommendation/cardModel'
import { FoodCard } from '@/features/recommendation/components/FoodCard'

const TYPES = ['Makanan berat', 'Cemilan', 'Minuman', 'Dessert']
const MOODS = ['Pedas', 'Manis', 'Gurih', 'Berkuah', 'Segar', 'Crispy']

function Section({ title, children }) {
  return (
    <section className="space-y-4">
      <h2 className="border-b-2 border-dashed border-krim-dk pb-2 text-xl">{title}</h2>
      {children}
    </section>
  )
}

export function ComponentGallery() {
  const toast = useToast()
  const [type, setType] = useState(TYPES[0])
  const [moods, setMoods] = useState(['Pedas'])
  const [price, setPrice] = useState(50000)
  const [radius, setRadius] = useState(2)
  const [tab, setTab] = useState('login')
  const [modalOpen, setModalOpen] = useState(false)
  const [progress, setProgress] = useState(40)

  function toggleMood(mood) {
    setMoods((current) => (current.includes(mood) ? current.filter((m) => m !== mood) : [...current, mood]))
  }

  return (
    <main className="mx-auto max-w-4xl space-y-10 px-4 py-8 lg:px-10">
      <header>
        <h1 className="text-3xl lg:text-4xl">Design system</h1>
        <p className="text-sm text-kopi-soft">Semua komponen di src/components dengan setiap variannya (F1).</p>
      </header>

      <Section title="Button">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Masuk <IconArrowRight size={20} aria-hidden="true" /></Button>
          <Button variant="daun">Daftar akun <IconSparkles size={20} aria-hidden="true" /></Button>
          <Button variant="white">Lihat lainnya</Button>
          <Button variant="ghost"><IconDice5 size={20} aria-hidden="true" /> Surprise me!</Button>
          <Button disabled>Nonaktif</Button>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="white" size="sm"><IconBrandGoogle size={18} aria-hidden="true" /> Ukuran kecil</Button>
          <Button href="/">Tautan ke Home</Button>
        </div>
        <div className="max-w-sm space-y-3">
          <Button fullWidth>Cari rekomendasi <IconSearch size={20} aria-hidden="true" /></Button>
          <Button variant="ghost" fullWidth><IconDice5 size={20} aria-hidden="true" /> Surprise me!</Button>
        </div>
      </Section>

      <Section title="Chip">
        <p className="text-sm font-semibold">Tipe makanan (pilih satu): {type}</p>
        <div className="flex flex-wrap gap-2 lg:gap-2.5">
          {TYPES.map((item) => (
            <Chip key={item} variant="type" selected={type === item} onClick={() => setType(item)}>{item}</Chip>
          ))}
        </div>
        <p className="text-sm font-semibold">Mood (bisa lebih dari satu): {moods.join(', ') || '-'}</p>
        <div className="flex flex-wrap gap-2 lg:gap-2.5">
          {MOODS.map((mood) => (
            <Chip key={mood} variant="mood" selected={moods.includes(mood)} onClick={() => toggleMood(mood)}>{mood}</Chip>
          ))}
        </div>
      </Section>

      <Section title="Input">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" placeholder="nama@email.com" />
          <Input label="Password" type="password" placeholder="Minimal 8 karakter" error="Minimal 8 karakter" />
          <Input variant="soft" aria-label="Lokasi" placeholder="Jl. Malioboro, Yogyakarta" />
        </div>
      </Section>

      <Section title="Slider">
        <Card shadow="none" className="space-y-1 p-3.5 lg:p-5">
          <p className="flex items-center gap-1.5 font-display text-base font-semibold"><IconWallet size={20} className="text-sambal" aria-hidden="true" /> Budget</p>
          <p className="font-display text-[22px] font-semibold text-sambal lg:text-[34px]">
            {price >= 200000 ? 'Rp 200.000+' : `Rp ${price.toLocaleString('id-ID')}`}
          </p>
          <Slider
            aria-label="Budget per porsi"
            min={10000}
            max={200000}
            step={5000}
            value={price}
            onChange={(event) => setPrice(Number(event.target.value))}
            minLabel="Rp 10rb"
            maxLabel="Rp 200rb+"
          />
        </Card>
        <Slider
          aria-label="Radius"
          aria-valuetext={`${radius} km`}
          min={1}
          max={10}
          value={radius}
          onChange={(event) => setRadius(Number(event.target.value))}
          minLabel="1 km"
          maxLabel="10 km"
        />
      </Section>

      <Section title="Tabs">
        <div className="max-w-sm">
          <Tabs
            label="Masuk atau daftar"
            idPrefix="demo-auth"
            value={tab}
            onChange={setTab}
            tabs={[{ value: 'login', label: 'Masuk' }, { value: 'signup', label: 'Daftar' }]}
          />
          <p id={`demo-auth-panel-${tab}`} role="tabpanel" aria-labelledby={`demo-auth-tab-${tab}`} className="mt-3 text-sm text-kopi-soft">
            Panel aktif: {tab === 'login' ? 'Masuk' : 'Daftar'}
          </p>
        </div>
      </Section>

      <Section title="Tag dan Avatar">
        <div className="flex flex-wrap gap-1.5">
          <Tag variant="mood">Pedas</Tag>
          <Tag variant="mood">Berkuah</Tag>
          <Tag variant="type">Makanan Berat</Tag>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <Avatar name="Amelia" size="sm" />
          <Avatar name="Amelia" size="md" />
          <Avatar name="Amelia" size="lg" tone="kunyit" />
          <Avatar name="Amelia" size="xl" tone="kunyit" />
        </div>
      </Section>

      <Section title="Card">
        <div className="grid gap-5 sm:grid-cols-2">
          <Card className="p-5">Putih, bayangan keras 6 px</Card>
          <Card tone="kunyit" className="p-5">Kunyit muda (kotak budget desktop)</Card>
          <Card tone="daun" shadow="sm" className="p-5">Daun muda, bayangan 4 px</Card>
          <Card tone="sambal" shadow="lg" className="flex items-center gap-3.5 p-5">
            <Avatar name="Amelia" size="lg" tone="kunyit" />
            <div>
              <h3 className="text-xl">Amelia</h3>
              <small>Pecinta pedas level dewa</small>
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Modal dan Toast">
        <div className="flex flex-wrap gap-4">
          <Button variant="daun" onClick={() => setModalOpen(true)}>Buka modal Cocok</Button>
          <Button variant="white" onClick={() => toast('Disimpan ke favorit')}>Tampilkan toast</Button>
          <Button variant="white" onClick={() => toast('Sudah ada di favorit')}>Toast lain</Button>
        </div>
        <Modal open={modalOpen} onClose={() => setModalOpen(false)} labelledBy="demo-modal-title" describedBy="demo-modal-text">
          <div className="mx-auto mb-3.5 grid size-[110px] -rotate-6 place-items-center rounded-xl border-[3px] border-kopi bg-kunyit">
            <IconSoup size={60} aria-hidden="true" />
          </div>
          <h2 id="demo-modal-title" className="text-[28px] text-daun-dk lg:text-[34px]">Cocok banget!</h2>
          <p id="demo-modal-text" className="mb-4 mt-1.5 text-sm text-kopi-soft lg:mb-5 lg:text-[15px]">
            Seblak Pedas Mercon di Seblak Mama Rina, cuma 0.4 km dari kamu.
          </p>
          <div className="flex flex-col gap-2.5 lg:flex-row-reverse">
            <Button variant="daun" className="lg:flex-1 lg:text-[15px]" onClick={() => setModalOpen(false)}>
              Lihat rute <IconRoute size={20} aria-hidden="true" />
            </Button>
            <Button variant="white" className="lg:flex-1 lg:text-[15px]" onClick={() => setModalOpen(false)}>
              Lihat lainnya
            </Button>
          </div>
        </Modal>
      </Section>

      <Section title="ProgressBar">
        <ProgressBar value={progress} label="Meracik rekomendasi" />
        <div className="flex gap-3">
          <Button size="sm" variant="white" onClick={() => setProgress((p) => Math.max(0, p - 20))}>-20%</Button>
          <Button size="sm" variant="white" onClick={() => setProgress((p) => Math.min(100, p + 20))}>+20%</Button>
        </div>
      </Section>

      <Section title="FoodCard (data contoh dari data/mockFoods.js)">
        <div className="grid gap-6 sm:grid-cols-2">
          {MOCK_ITEMS.map((item) => (
            <div key={item.item_id} className="h-[460px] overflow-hidden rounded-[28px] border-[3px] border-kopi bg-white shadow-block">
              <FoodCard card={itemToCard(item)} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="EmptyState">
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <EmptyState
              icon={IconMoodEmpty}
              title="Udah semua!"
              description="Belum ada yang pas? Coba ubah mood atau acak lagi."
            >
              <Button><IconArrowsShuffle size={20} aria-hidden="true" /> Lihat alternatif</Button>
              <Button variant="white">Ubah preferensi</Button>
            </EmptyState>
          </Card>
          <EmptyState
            variant="placeholder"
            icon={IconStar}
            description="Belum ada favorit. Tekan tombol bintang di kartu untuk menyimpan."
          >
            <Button href="/">Cari makanan <IconArrowRight size={20} aria-hidden="true" /></Button>
          </EmptyState>
        </div>
      </Section>
    </main>
  )
}
