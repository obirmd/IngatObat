'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

type Reminder = {
  scheduleId: string
  medicationId: string
  elderlyName?: string
  medicationName: string
  dosage: string
  photoUrl: string | null
  timeOfDay: string
  instruction: 'before_meal' | 'after_meal' | 'any'
  scheduledAt: string
  status: 'pending' | 'missed' | 'taken' | 'skipped'
  logId: string | null
}
type TodayResponse = { date: string; data: Reminder[] }
type Envelope<T> = { ok?: boolean; data?: T; error?: string }
const POLL_INTERVAL = 30_000

export default function ReminderExperience() {
  const [items, setItems] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [skipTarget, setSkipTarget] = useState<Reminder | null>(null)
  const [skipReason, setSkipReason] = useState('lupa')
  const [actionMessage, setActionMessage] = useState('')
  const [actionMessageType, setActionMessageType] = useState<'success' | 'error' | null>(null)
  const [clock, setClock] = useState<number | null>(null)
  const [voiceReady, setVoiceReady] = useState(false)
  const spoken = useRef(new Set<string>())
  const inFlight = useRef(new Set<string>())

  const refresh = useCallback(async (quiet = false) => {
    try {
      const response = await fetch('/api/schedules/today', { credentials: 'same-origin', cache: 'no-store' })
      const body = await response.json() as Envelope<TodayResponse>
      if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Jadwal belum dapat dimuat.')
      setItems(body.data?.data ?? [])
      setLoadError('')
    } catch (error) {
      if (!quiet) setLoadError(error instanceof Error ? error.message : 'Periksa koneksi lalu coba lagi.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    setClock(Date.now())
    void refresh()
    const poll = window.setInterval(() => { void refresh(true); setClock(Date.now()) }, POLL_INTERVAL)
    const tick = window.setInterval(() => setClock(Date.now()), 5_000)
    return () => { window.clearInterval(poll); window.clearInterval(tick) }
  }, [refresh])

  const due = useMemo(() => clock === null ? [] : items.filter((item) => new Date(item.scheduledAt).getTime() <= clock && (item.status === 'pending' || item.status === 'missed')), [items, clock])
  const next = useMemo(() => clock === null ? undefined : items.find((item) => new Date(item.scheduledAt).getTime() > clock), [items, clock])

  const speak = useCallback((item: Reminder) => {
    if (!('speechSynthesis' in window)) { setActionMessage('Suara belum didukung oleh perangkat ini.'); return }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(`Waktunya minum ${item.medicationName}. Dosis ${item.dosage}. ${instructionSpeech(item.instruction)}.`)
    utterance.lang = 'id-ID'
    utterance.rate = 0.88
    utterance.pitch = 1
    const indonesianVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith('id'))
    if (indonesianVoice) utterance.voice = indonesianVoice
    window.speechSynthesis.speak(utterance)
    setVoiceReady(true)
  }, [])

  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.getVoices()
    const onVoices = () => window.speechSynthesis.getVoices()
    window.speechSynthesis.addEventListener('voiceschanged', onVoices)
    return () => { window.speechSynthesis.removeEventListener('voiceschanged', onVoices); window.speechSynthesis.cancel() }
  }, [])

  useEffect(() => {
    if (!due.length) return
    for (const item of due) {
      const key = `${item.scheduleId}:${item.scheduledAt}`
      if (!spoken.current.has(key)) {
        spoken.current.add(key)
        speak(item)
        break
      }
    }
  }, [due, speak])

  async function logAction(item: Reminder, status: 'taken' | 'skipped', reason?: string) {
    if (status === 'taken') {
      const recipient = item.elderlyName ? ` untuk ${item.elderlyName}` : ''
      if (!window.confirm(`Konfirmasi sudah minum ${item.medicationName}${recipient}?`)) return
    }
    const actionKey = `${item.scheduleId}:${item.scheduledAt}`
    if (inFlight.current.has(actionKey)) return
    inFlight.current.add(actionKey)
    setBusy(item.scheduleId); setActionMessage(''); setActionMessageType(null)
    try {
      const response = await fetch('/api/medication-logs', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduleId: item.scheduleId, scheduledAt: item.scheduledAt, status, ...(status === 'taken' ? { takenAt: new Date().toISOString() } : { skipReason: reason }) }),
      })
      const body = await response.json() as Envelope<unknown>
      if (!response.ok || body.ok === false) throw new Error(body.error ?? 'Status minum belum tersimpan.')
      setActionMessage(status === 'taken' ? `${item.medicationName} dicatat sudah diminum.` : `${item.medicationName} dicatat dilewati.`)
      setActionMessageType('success')
      setSkipTarget(null)
      await refresh(true)
    } catch (error) {
      setActionMessage(error instanceof Error ? error.message : 'Status minum belum tersimpan.')
      setActionMessageType('error')
    }
    finally { inFlight.current.delete(actionKey); setBusy(null) }
  }

  return <main className="reminder-experience" aria-label="Layar pengingat obat">
    <header className="reminder-topbar"><div className="reminder-brand"><span aria-hidden="true"><img src="/uploads/logo-ingatobat.webp" alt="" /></span><strong>IngatObat</strong></div><div className="reminder-topbar__right"><div className="reminder-clock"><span className="reminder-live-dot" /><time dateTime={clock === null ? undefined : new Date(clock).toISOString()}>{clock === null ? '--:--' : new Date(clock).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</time></div><button type="button" className="reminder-voice-toggle" onClick={() => { setVoiceReady(true); if (due[0]) speak(due[0]) }} aria-label="Bacakan pengingat"><SoundIcon />{voiceReady ? 'Bacakan' : 'Aktifkan suara'}</button><Link className="reminder-back-dashboard" href="/dashboard">Kembali ke dashboard</Link></div></header>
    <section className="reminder-main">
      <div className="reminder-heading"><span className="reminder-kicker">PENGINGAT OBAT</span><h1>{due.length ? 'Waktunya minum obat' : 'Jadwal minum hari ini'}</h1><p>{due.length ? 'Silakan periksa nama obat dan dosisnya.' : 'Layar ini akan memperbarui jadwal secara otomatis.'}</p></div>
      {loading ? <div className="reminder-message" role="status">Memuat jadwal obat…</div> : loadError ? <div className="reminder-message reminder-message--error" role="alert"><p>{loadError}</p><button type="button" onClick={() => void refresh()}>Coba lagi</button></div> : items.length === 0 ? <div className="reminder-message"><span className="reminder-empty-icon" aria-hidden="true">✓</span><h2>Tidak ada jadwal hari ini</h2><p>Jika jadwal obat sudah ditambahkan, jadwal akan tampil di sini.</p></div> : due.length > 0 ? <div className="reminder-card-list">{due.map((item) => <article className={`reminder-card${item.status === 'missed' ? ' reminder-card--missed' : ''}`} key={`${item.scheduleId}:${item.scheduledAt}`}>
        <div className="reminder-card__photo">{item.photoUrl ? <img src={item.photoUrl} alt={`Kemasan ${item.medicationName}`} /> : <span aria-hidden="true">💊</span>}</div>
        <div className="reminder-card__content"><span className="reminder-time">JAM {item.timeOfDay}{item.elderlyName ? ` · UNTUK ${item.elderlyName.toUpperCase()}` : ''}</span><h2>{item.medicationName}</h2><p className="reminder-dosage">{item.dosage}</p><p className="reminder-instruction">{instructionLabel(item.instruction)}</p>
          {item.status === 'missed' ? <div className="reminder-status reminder-status--missed">Waktu minum ini terlewat. Hubungi keluarga untuk bantuan.</div> : <div className="reminder-card__actions"><button type="button" className="reminder-taken" disabled={busy === item.scheduleId} onClick={() => void logAction(item, 'taken')}>{busy === item.scheduleId ? 'Menyimpan…' : 'Sudah minum'}</button><button type="button" className="reminder-skipped" disabled={busy === item.scheduleId} onClick={() => { setSkipTarget(item); setSkipReason('lupa') }}>Lewati</button><button type="button" className="reminder-speak" onClick={() => speak(item)}>Dengarkan lagi</button></div>}
        </div>
      </article>)}</div> : <div className="reminder-message reminder-message--calm"><span className="reminder-empty-icon" aria-hidden="true">✓</span><h2>Belum waktunya minum obat</h2><p>{next ? `Pengingat berikutnya pukul ${next.timeOfDay} untuk ${next.medicationName}.` : 'Semua jadwal hari ini sudah selesai.'}</p></div>}
      {actionMessage && <p className={`reminder-feedback reminder-feedback--${actionMessageType ?? 'success'}`} role={actionMessageType === 'error' ? 'alert' : 'status'}><span aria-hidden="true">{actionMessageType === 'error' ? '!' : '✓'}</span>{actionMessage}</p>}
      {items.length > 0 && <section className="reminder-timeline" aria-label="Jadwal hari ini"><h2>Jadwal hari ini</h2><div>{items.map((item) => <span className={`reminder-timeline__item reminder-timeline__item--${item.status}`} key={`${item.scheduleId}:${item.scheduledAt}`}><strong>{item.timeOfDay}</strong>{item.medicationName}<small>{statusLabel(item.status)}</small></span>)}</div></section>}
    </section>
    <footer className="reminder-footer"><span>Jika Anda ragu, minta bantuan keluarga.</span><span>Suara: Bahasa Indonesia</span></footer>
    {skipTarget && <div className="reminder-modal-backdrop"><section className="reminder-skip-modal" role="dialog" aria-modal="true" aria-labelledby="skip-title"><h2 id="skip-title">Mengapa obat dilewati?</h2><p>Pilih alasan agar keluarga tahu cara membantu.</p><label>Alasan<select value={skipReason} onChange={(event) => setSkipReason(event.target.value)}><option value="lupa">Lupa</option><option value="mual">Merasa mual</option><option value="obat habis">Obat habis</option></select></label><div><button type="button" className="reminder-skipped" onClick={() => setSkipTarget(null)}>Kembali</button><button type="button" className="reminder-taken" disabled={busy === skipTarget.scheduleId} onClick={() => void logAction(skipTarget, 'skipped', skipReason)}>Simpan alasan</button></div></section></div>}
  </main>
}

function instructionLabel(value: Reminder['instruction']) {
  if (value === 'before_meal') return 'Minum sebelum makan'
  if (value === 'after_meal') return 'Minum sesudah makan'
  return 'Aturan makan: bebas'
}
function instructionSpeech(value: Reminder['instruction']) {
  if (value === 'before_meal') return 'Minum sebelum makan'
  if (value === 'after_meal') return 'Minum sesudah makan'
  return 'Tidak ada aturan khusus sebelum atau sesudah makan'
}
function statusLabel(value: Reminder['status']) {
  if (value === 'taken') return 'Sudah diminum'
  if (value === 'skipped') return 'Dilewati'
  if (value === 'missed') return 'Terlewat'
  return 'Menunggu'
}

function SoundIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Z" /><path d="M17 9a5 5 0 0 1 0 6m2.5-8.5a8.5 8.5 0 0 1 0 11" /></svg>
}
