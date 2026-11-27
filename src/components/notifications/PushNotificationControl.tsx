'use client'

import { useEffect, useState } from 'react'

type PushConfig = { publicKey: string | null; subscribed: boolean; subscriptionCount: number }
type ApiEnvelope<T> = { ok?: boolean; data?: T; error?: string }

export function PushNotificationControl() {
  const [config, setConfig] = useState<PushConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadConfig() {
    const response = await fetch('/api/push-subscriptions', { credentials: 'same-origin', cache: 'no-store' })
    const result = await response.json() as ApiEnvelope<PushConfig>
    if (!response.ok || !result.data) throw new Error(result.error ?? 'Status notifikasi belum dapat dimuat.')
    setConfig(result.data)
  }

  useEffect(() => { void loadConfig().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Status push belum dapat dimuat.')) }, [])

  async function togglePush() {
    setBusy(true); setError(''); setMessage('')
    try {
      if (!config?.publicKey) throw new Error('Notifikasi push belum dikonfigurasi oleh pengelola aplikasi.')
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        throw new Error('Perangkat atau browser ini belum mendukung notifikasi push.')
      }
      const registration = await navigator.serviceWorker.register('/sw.js')
      const existing = await registration.pushManager.getSubscription()
      if (config.subscribed && existing) {
        const response = await fetch('/api/push-subscriptions', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: existing.endpoint }) })
        const result = await response.json() as ApiEnvelope<unknown>
        if (!response.ok || result.ok === false) throw new Error(result.error ?? 'Notifikasi belum dapat dimatikan.')
        await existing.unsubscribe()
        setMessage('Notifikasi push dimatikan untuk perangkat ini.')
      } else {
        let permission = Notification.permission
        if (permission === 'default') permission = await Notification.requestPermission()
        if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Izin notifikasi ditolak. Ubah izin situs di pengaturan browser.' : 'Izin notifikasi belum diberikan.')
        const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(config.publicKey) })
        const response = await fetch('/api/push-subscriptions', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription.toJSON()) })
        const result = await response.json() as ApiEnvelope<unknown>
        if (!response.ok || result.ok === false) throw new Error(result.error ?? 'Pendaftaran notifikasi belum berhasil.')
        setMessage('Pengingat push aktif di perangkat ini.')
      }
      await loadConfig()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Pengaturan notifikasi belum berhasil.') }
    finally { setBusy(false) }
  }

  return <section className="push-control" aria-label="Pengaturan notifikasi push"><div className="push-control__copy"><span className="app-eyebrow">PENGINGAT DI PERANGKAT</span><h2>{config?.subscribed ? 'Notifikasi push aktif' : 'Aktifkan pengingat push'}</h2><p>Izinkan IngatObat mengingatkan saat waktunya minum obat, termasuk ketika aplikasi tidak terbuka.</p>{message && <small className="push-control__success" role="status">{message}</small>}{error && <small className="push-control__error" role="alert">{error}</small>}</div><button type="button" className="workspace-primary-action" onClick={() => void togglePush()} disabled={busy || !config}>{busy ? 'Memproses…' : config?.subscribed ? 'Matikan di perangkat ini' : 'Aktifkan notifikasi'}</button></section>
}

function decodeVapidKey(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  const binary = window.atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}
