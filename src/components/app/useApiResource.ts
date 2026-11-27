'use client'

import { useCallback, useEffect, useState } from 'react'

type ApiEnvelope<T> = { ok?: boolean; data?: T; error?: string }
export function useApiResource<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const retry = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    if (!url) {
      setData(null)
      setLoading(false)
      setError(null)
      return () => controller.abort()
    }
    setLoading(true)
    setError(null)
    fetch(url, { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => {
        const body = await response.json() as ApiEnvelope<T>
        if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Permintaan tidak berhasil.')
        setData(body.data ?? null)
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return
        setError(reason instanceof Error ? reason.message : 'Terjadi kesalahan saat memuat data.')
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [url, revision])

  return { data, loading, error, retry }
}
