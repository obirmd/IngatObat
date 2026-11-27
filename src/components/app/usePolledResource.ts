'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type ApiEnvelope<T> = { ok?: boolean; data?: T; error?: string }

export function usePolledResource<T>(url: string, intervalMs = 30_000) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const loadedRef = useRef(false)

  const refresh = useCallback(async (silent = false) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    if (!silent && !loadedRef.current) setLoading(true)
    try {
      const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
      const body = await response.json() as ApiEnvelope<T>
      if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Data belum dapat dimuat.')
      setData(body.data ?? null)
      setError(null)
      loadedRef.current = true
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return
      if (!silent || !loadedRef.current) setError(reason instanceof Error ? reason.message : 'Data belum dapat dimuat.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [url])

  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => { void refresh(true) }, intervalMs)
    const onFocus = () => { if (document.visibilityState === 'visible') void refresh(true) }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      controllerRef.current?.abort()
    }
  }, [refresh, intervalMs])

  return { data, loading, error, retry: () => void refresh() }
}
