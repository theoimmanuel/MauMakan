import { describe, expect, it } from 'vitest'
import { formatWhen } from '@/utils/format'

describe('formatWhen', () => {
  const now = new Date(2026, 10, 30, 20, 0)

  it('menampilkan "Hari ini" dan "Kemarin"', () => {
    expect(formatWhen(new Date(2026, 10, 30, 12, 30), now)).toBe('Hari ini, 12.30')
    expect(formatWhen(new Date(2026, 10, 29, 23, 59), now)).toBe('Kemarin, 23.59')
  })

  it('menampilkan tanggal, dengan tahun bila berbeda', () => {
    expect(formatWhen(new Date(2026, 10, 28, 8, 5), now)).toBe('28 Nov, 08.05')
    expect(formatWhen(new Date(2025, 11, 3, 8, 15), now)).toBe('3 Des 2025, 08.15')
  })

  it('mengembalikan teks kosong untuk tanggal tidak valid', () => {
    expect(formatWhen('bukan tanggal', now)).toBe('')
  })
})
