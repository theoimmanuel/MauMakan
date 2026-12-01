'use client'

import { createContext, useContext, useEffect, useState } from 'react'

const NavContext = createContext(null)

/** Menyimpan apakah navigasi bawah (mobile) sedang disembunyikan, mis. saat loading. */
export function NavProvider({ children }) {
  const [bottomNavHidden, setBottomNavHidden] = useState(false)
  return <NavContext.Provider value={{ bottomNavHidden, setBottomNavHidden }}>{children}</NavContext.Provider>
}

export function useBottomNavHidden() {
  return useContext(NavContext)?.bottomNavHidden ?? false
}

/** Menyembunyikan navigasi bawah selama `hidden` bernilai true. */
export function useHideBottomNav(hidden = true) {
  const setHidden = useContext(NavContext)?.setBottomNavHidden
  useEffect(() => {
    if (!setHidden || !hidden) return undefined
    setHidden(true)
    return () => setHidden(false)
  }, [hidden, setHidden])
}
