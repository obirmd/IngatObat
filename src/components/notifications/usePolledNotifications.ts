'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type InAppNotification = {
  id: string
  type: string
  title: string
  message: string
  elderlyName?: string | null
  medicationName: string | null
  scheduleTime: string | null
  scheduledAt: string
  createdAt: string
  is_read: boolean
}
type ApiEnvelope = { ok?: boolean; data?: InAppNotification[]; unreadCount?: number; error?: string }
const POLL_INTERVAL = 30_000

export function usePolledNotifications() {
  const [items, setItems] = useState<InAppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const hasLoadedRef = useRef(false)

  const refresh = useCallback(async (silent = false) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    if (!silent && !hasLoadedRef.current) setLoading(true)
    try {
      const response = await fetch('/api/notifications', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
      const body = await response.json() as ApiEnvelope
      if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Notifikasi belum dapat dimuat.')
      const nextItems = body.data ?? []
      setItems(nextItems)
      setUnreadCount(body.unreadCount ?? nextItems.filter((item) => !item.is_read).length)
      setError(null)
      hasLoadedRef.current = true
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return
      if (!silent || !hasLoadedRef.current) setError(reason instanceof Error ? reason.message : 'Notifikasi belum dapat dimuat.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const interval = window.setInterval(() => { void refresh(true) }, POLL_INTERVAL)
    const onFocus = () => { if (document.visibilityState === 'visible') void refresh(true) }
    const onNotificationChange = () => { void refresh(true) }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('ingatobat:notifications-changed', onNotificationChange)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('ingatobat:notifications-changed', onNotificationChange)
      controllerRef.current?.abort()
    }
  }, [refresh])

  return { items, unreadCount, loading, error, refresh }
}
