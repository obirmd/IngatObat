'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useApiResource } from '@/components/app/useApiResource'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { PushNotificationControl } from '@/components/notifications/PushNotificationControl'

type Notification = {
  id: string
  type: string
  title: string
  message: string
  medicationName: string | null
  scheduleTime: string | null
  scheduledAt: string
  createdAt: string
  is_read: boolean
}

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const url = unreadOnly ? '/api/notifications?unread=true' : '/api/notifications'
  const { data, loading, error, retry } = useApiResource<Notification[]>(url)
  const lowStock = data?.filter((item) => item.type === 'low_stock' && !item.is_read) ?? []
  const unreadCount = data?.filter((item) => !item.is_read).length ?? 0

  useEffect(() => {
    const onChanged = () => retry()
    window.addEventListener('ingatobat:notifications-changed', onChanged)
    return () => window.removeEventListener('ingatobat:notifications-changed', onChanged)
  }, [retry])

  async function markRead(item: Notification) {
    setMarkingId(item.id); setActionError('')
    try {
      const response = await fetch(`/api/notifications/${item.id}`, { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_read: true }) })
      const result = await response.json() as { ok?: boolean; error?: string }
      if (!response.ok || result.ok === false) throw new Error(result.error ?? 'Notifikasi belum dapat ditandai dibaca.')
      window.dispatchEvent(new Event('ingatobat:notifications-changed'))
    } catch (reason) { setActionError(reason instanceof Error ? reason.message : 'Notifikasi belum dapat ditandai dibaca.') }
    finally { setMarkingId(null) }
  }

  return <div className="page-stack">
    <section className="page-lead"><span className="app-eyebrow">PESAN</span><h2>Notifikasi</h2><p>Pengingat obat, stok hampir habis, dan informasi terbaru untuk keluarga.</p></section>
    <PushNotificationControl />
    {lowStock.length > 0 && <section className="low-stock-banner" aria-label="Peringatan stok obat hampir habis"><div className="low-stock-banner__icon" aria-hidden="true">!</div><div className="low-stock-banner__copy"><span className="app-eyebrow">PERLU DIPERIKSA · {lowStock.length} OBAT</span><h2>Stok obat hampir habis</h2><ul>{lowStock.slice(0, 3).map((item) => <li key={item.id}><strong>{item.medicationName ?? item.title}</strong><span>{item.message}</span></li>)}</ul>{lowStock.length > 3 && <p>Dan {lowStock.length - 3} peringatan stok lainnya.</p>}</div><Link href="/obat" className="workspace-primary-action">Periksa stok obat</Link></section>}

    <section className="content-section">
      <div className="section-heading notification-page-heading"><div><span className="app-eyebrow">PESAN TERBARU</span><h2>Semua notifikasi <span className="notification-count">{unreadCount} belum dibaca</span></h2></div><div className="notification-filters" role="group" aria-label="Filter notifikasi"><button type="button" className={!unreadOnly ? 'is-selected' : ''} aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Semua</button><button type="button" className={unreadOnly ? 'is-selected' : ''} aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Belum dibaca</button></div></div>
      {actionError && <p className="workspace-form__error" role="alert">{actionError}</p>}
      {loading ? <LoadingState label="Memuat notifikasi…" /> : error ? <ErrorState description={error} action={{ label: 'Coba lagi', onClick: retry }} /> : !data?.length ? <EmptyState title={unreadOnly ? 'Tidak ada notifikasi baru' : 'Belum ada notifikasi'} description={unreadOnly ? 'Semua notifikasi sudah dibaca.' : 'Pengingat dan pembaruan obat akan muncul di sini.'} /> : <div className="notification-list">{data.map((item) => <article className={`notification-row${item.is_read ? '' : ' is-unread'}${item.type === 'low_stock' ? ' notification-row--low-stock' : ''}`} key={item.id}><span className={`notification-dot notification-dot--${item.type}`} aria-hidden="true" /><div><div className="notification-row__heading"><h3>{item.title}</h3><time>{new Date(item.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</time></div><p>{item.message}</p>{item.medicationName && <span className="notification-medication">{item.medicationName}{item.scheduleTime ? ` · ${new Date(item.scheduleTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>}</div>{item.is_read ? <span className="read-label">Sudah dibaca</span> : <button type="button" className="notification-mark-read" disabled={markingId === item.id} onClick={() => void markRead(item)}>{markingId === item.id ? 'Menyimpan…' : 'Tandai dibaca'}</button>}</article>)}</div>}
    </section>
  </div>
}
