'use client'

import Link from 'next/link'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { useApiResource } from '@/components/app/useApiResource'
import { usePolledResource } from '@/components/app/usePolledResource'
import { usePolledNotifications } from '@/components/notifications/usePolledNotifications'
import { useState } from 'react'

type Profile = { id: string; name: string }
type TodayItem = { scheduleId: string; elderlyId: string; elderlyName: string; medicationName: string; dosage: string; timeOfDay: string; scheduledAt: string; status: string }
type TodayResponse = { date: string; data: TodayItem[] }
type ApiEnvelope<T> = { ok?: boolean; data?: T; error?: string }
type Period = { adherencePercentage: number; total: number; taken: number; missed: number; skipped: number; mostMissedMedication: { name: string; elderlyName: string; missed: number } | null }
type Adherence = { last7Days: Period; last30Days: Period }

export default function DashboardPage() {
  const profiles = useApiResource<Profile[]>('/api/elderly')
  const [elderlyId, setElderlyId] = useState('')
  const todayUrl = elderlyId ? `/api/schedules/today?elderlyId=${encodeURIComponent(elderlyId)}` : '/api/schedules/today'
  const adherenceUrl = elderlyId ? `/api/dashboard/adherence?elderlyId=${encodeURIComponent(elderlyId)}` : '/api/dashboard/adherence'
  const today = usePolledResource<TodayResponse>(todayUrl)
  const adherence = useApiResource<Adherence>(adherenceUrl)
  const notifications = usePolledNotifications()
  const [busySchedule, setBusySchedule] = useState<string | null>(null)
  const [confirmedSchedules, setConfirmedSchedules] = useState<Set<string>>(() => new Set())
  const [logError, setLogError] = useState('')
  const items = today.data?.data ?? []
  const statusOf = (item: TodayItem) => confirmedSchedules.has(item.scheduleId) ? 'taken' : item.status
  const todayTaken = items.filter((item) => statusOf(item) === 'taken').length
  const todayWaiting = items.filter((item) => statusOf(item) === 'pending').length
  const todayMissed = items.filter((item) => statusOf(item) === 'missed').length
  const week = adherence.data?.last7Days
  const escalations = notifications.items.filter((item) => item.type === 'missed_escalation' && !item.is_read)
  const selectedProfileName = profiles.data?.find((profile) => profile.id === elderlyId)?.name

  async function confirmTaken(item: TodayItem) {
    if (busySchedule) return
    const recipient = item.elderlyName ? ` untuk ${item.elderlyName}` : ''
    if (!window.confirm(`Konfirmasi sudah minum ${item.medicationName}${recipient}?`)) return
    setBusySchedule(item.scheduleId); setLogError('')
    try {
      const response = await fetch('/api/medication-logs', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduleId: item.scheduleId, scheduledAt: item.scheduledAt, status: 'taken', takenAt: new Date().toISOString() }),
      })
      const body = await response.json() as ApiEnvelope<unknown>
      if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Konfirmasi minum belum tersimpan.')
      setConfirmedSchedules((current) => new Set(current).add(item.scheduleId))
      today.retry()
    } catch (error) {
      setLogError(error instanceof Error ? error.message : 'Konfirmasi minum belum tersimpan.')
    } finally { setBusySchedule(null) }
  }

  return <div className="page-stack dashboard-workspace">
    <section className="dashboard-intro">
      <div><span className="app-eyebrow">RINGKASAN HARIAN{selectedProfileName ? ` · ${selectedProfileName.toLocaleUpperCase('id-ID')}` : ''}</span><h2>Pantau obat hari ini</h2><p>Status minum obat dan ringkasan kepatuhan keluarga.</p></div>
      <div className="dashboard-date"><span>HARI INI</span><strong>{today.data?.date ?? '—'}</strong></div>
    </section>

    {(profiles.data?.length ?? 0) > 1 && <label className="profile-select"><span>Filter lansia</span><select value={elderlyId} onChange={(event) => setElderlyId(event.target.value)}><option value="">Semua lansia</option>{profiles.data?.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}

    {notifications.error && !notifications.items.length ? <ErrorState title="Pemberitahuan belum dapat dimuat" description={notifications.error} action={{ label: 'Coba lagi', onClick: () => { void notifications.refresh() } }} /> : escalations.length > 0 && <section className="dashboard-escalations" aria-label="Eskalasi obat terlewat" role="status"><div className="dashboard-escalations__icon" aria-hidden="true">!</div><div className="dashboard-escalations__content"><span className="app-eyebrow">PERLU TINDAKAN KELUARGA</span><h2>{escalations.length === 1 ? 'Obat belum dikonfirmasi' : `${escalations.length} obat belum dikonfirmasi`}</h2><ul>{escalations.slice(0, 3).map((item) => <li key={item.id}><strong>{item.elderlyName ? `${item.elderlyName} · ` : ''}{item.medicationName ?? item.title}</strong><span>{item.message}</span><time>{new Date(item.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul><Link href="/notifikasi">Lihat semua pemberitahuan →</Link></div></section>}

    <section className="content-section">
      <div className="section-heading"><div><span className="app-eyebrow">JADWAL OBAT</span><h2>Obat hari ini</h2></div><Link className="text-link" href="/jadwal">Buka semua jadwal <span aria-hidden="true">→</span></Link></div>
      {today.loading ? <LoadingState label="Memuat jadwal hari ini…" /> : today.error ? <ErrorState description={today.error} action={{ label: 'Muat ulang jadwal', onClick: today.retry }} /> : items.length === 0 ? <EmptyState title="Belum ada jadwal hari ini" description="Jadwal aktif yang jatuh pada hari ini akan muncul di sini." action={{ label: 'Lihat obat', onClick: () => window.location.assign('/obat') }} /> : <>
        <section className="summary-grid" aria-label="Ringkasan obat hari ini">
          <SummaryTile label="Jadwal hari ini" value={String(items.length)} tone="green" />
          <SummaryTile label="Sudah minum" value={String(todayTaken)} tone="blue" />
          <SummaryTile label="Menunggu" value={String(todayWaiting)} tone="sand" />
          <SummaryTile label="Terlewat" value={String(todayMissed)} tone="red" />
        </section>
        {logError && <p className="workspace-form__error" role="alert">{logError}</p>}
        <div className="schedule-list">{items.map((item) => { const status = statusOf(item); return <article className="schedule-row" key={item.scheduleId}><span className="schedule-time">{item.timeOfDay}</span><div className="schedule-row__copy"><div><span className="schedule-row__detail-label">Nama obat</span><h3>{item.medicationName}</h3></div><div><span className="schedule-row__detail-label">Untuk lansia</span><p>{item.elderlyName}</p></div><div><span className="schedule-row__detail-label">Dosis yang diminum</span><p>{item.dosage}</p></div></div><span className={`status-pill status-pill--${status}`}>{statusLabel(status)}</span>{status === 'pending' && <button className="schedule-confirm-button" type="button" onClick={() => void confirmTaken(item)} disabled={busySchedule !== null}>{busySchedule === item.scheduleId ? 'Menyimpan…' : 'Sudah minum'}</button>}</article> })}</div>
      </>}
    </section>

    <section className="content-section">
      <div className="section-heading"><div><span className="app-eyebrow">RIWAYAT KEPATUHAN</span><h2>Ringkasan 7 hari</h2></div><Link className="text-link" href="/kepatuhan">Lihat riwayat <span aria-hidden="true">→</span></Link></div>
      {adherence.loading ? <LoadingState label="Menghitung kepatuhan 7 hari…" /> : adherence.error ? <ErrorState description={adherence.error} action={{ label: 'Muat ulang ringkasan', onClick: adherence.retry }} /> : !week || week.total === 0 ? <EmptyState title="Belum ada catatan kepatuhan" description="Ringkasan 7 hari akan tersedia setelah ada log minum obat yang tercatat." /> : <article className="weekly-adherence-card">
        <div className="weekly-adherence-card__rate"><strong>{week.adherencePercentage}%</strong><span>tepat waktu<br />dalam 7 hari terakhir</span></div>
        <div className="weekly-adherence-card__details"><div className="weekly-adherence-card__counts"><Count label="Sudah minum" value={week.taken} /><Count label="Terlewat" value={week.missed} /><Count label="Dilewati" value={week.skipped} /></div><p>Paling sering terlewat: <strong>{week.mostMissedMedication?.name ?? 'Belum ada'}</strong>{week.mostMissedMedication ? ` · ${week.mostMissedMedication.elderlyName} (${week.mostMissedMedication.missed} kali)` : ''}</p></div>
      </article>}
    </section>

    <section className="quick-links"><Link href="/obat"><span className="quick-link__number">01</span><span><strong>Daftar obat</strong><small>Lihat obat dan sisa stok</small></span><span aria-hidden="true">↗</span></Link><Link href="/pengingat"><span className="quick-link__number">02</span><span><strong>Layar pengingat</strong><small>Buka tampilan minum obat lansia</small></span><span aria-hidden="true">↗</span></Link></section>
  </div>
}

function SummaryTile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <article className={`summary-tile summary-tile--${tone}`}><span>{label}</span><strong>{value}</strong><span className="summary-tile__icon" aria-hidden="true"><SummaryIcon tone={tone} /></span></article>
}
function SummaryIcon({ tone }: { tone: string }) {
  const icon = tone === 'green'
    ? <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M8 3v4m8-4v4M4 10h16M8 14h3m-3 3h6" /></>
    : tone === 'blue'
      ? <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>
      : tone === 'sand'
        ? <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
        : <><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></>
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
}
function Count({ label, value }: { label: string; value: number }) { return <div><strong>{value}</strong><span>{label}</span></div> }
function statusLabel(status: string) {
  if (status === 'taken') return 'Sudah Minum'
  if (status === 'missed') return 'Terlewat'
  if (status === 'skipped') return 'Dilewati'
  return 'Menunggu'
}
