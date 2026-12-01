'use client'

import { useSyncExternalStore } from 'react'
import { getMealTime } from '@/utils/mealTime'

function subscribe(onChange) {
  const timer = setInterval(onChange, 60_000)
  return () => clearInterval(timer)
}

/** Waktu makan saat ini, diperbarui tiap menit. Null saat render di server. */
export function useMealTime() {
  return useSyncExternalStore(subscribe, () => getMealTime(), () => null)
}
