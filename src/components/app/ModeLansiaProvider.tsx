'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'ingatobat:mode-lansia'
type ModeContextValue = { enabled: boolean; toggle: () => void }
const ModeContext = createContext<ModeContextValue | null>(null)

export function ModeLansiaProvider({ children, defaultEnabled = false }: { children: React.ReactNode; defaultEnabled?: boolean }) {
  const [enabled, setEnabled] = useState(defaultEnabled)

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    const next = stored === null ? defaultEnabled : stored === 'true'
    setEnabled(next)
    document.documentElement.classList.toggle('mode-lansia', next)
  }, [defaultEnabled])

  const toggle = useCallback(() => {
    setEnabled((current) => {
      const next = !current
      document.documentElement.classList.toggle('mode-lansia', next)
      window.localStorage.setItem(STORAGE_KEY, String(next))
      return next
    })
  }, [])

  const value = useMemo(() => ({ enabled, toggle }), [enabled, toggle])
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
}

export function useModeLansia() {
  const value = useContext(ModeContext)
  if (!value) throw new Error('useModeLansia harus digunakan di dalam ModeLansiaProvider')
  return value
}
