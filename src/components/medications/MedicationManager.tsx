'use client'

import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { z } from 'zod'
import { useApiResource } from '@/components/app/useApiResource'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { PackagePhotoUpload } from '@/components/medications/PackagePhotoUpload'

type Profile = { id: string; name: string }
type Schedule = { id: string; timeOfDay: string; instruction: 'before_meal' | 'after_meal' | 'any'; daysOfWeek: string[] }
type Medication = { id: string; elderlyId: string; elderlyName: string; name: string; dosage: string; stockTablets: number | null; remainingTablets: number | null; photoUrl: string | null; schedules: Schedule[] }
type PendingMedication = { id: string; name: string }
const weekdays = [
  ['monday', 'Senin'], ['tuesday', 'Selasa'], ['wednesday', 'Rabu'], ['thursday', 'Kamis'],
  ['friday', 'Jumat'], ['saturday', 'Sabtu'], ['sunday', 'Minggu'],
] as const
const instructionOptions = [
  { id: 'any', name: 'Tidak ada aturan' },
  { id: 'before_meal', name: 'Sebelum makan' },
  { id: 'after_meal', name: 'Sesudah makan' },
]
const formSchema = z.object({
  name: z.string().trim().min(1, 'Nama obat wajib diisi').max(100, 'Nama obat maksimal 100 karakter'),
  dosage: z.string().trim().min(1, 'Dosis wajib diisi').max(50, 'Dosis maksimal 50 karakter'),
  stock: z.string().refine((value) => value === '' || (/^\d+$/.test(value) && Number(value) >= 0), 'Jumlah tablet harus berupa angka 0 atau lebih'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam minum wajib diisi'),
  days: z.array(z.string()).min(1, 'Pilih minimal satu hari'),
  instruction: z.enum(['before_meal', 'after_meal', 'any']),
})

async function send<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method, credentials: 'same-origin',
    ...(body instanceof FormData ? { body } : body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const result = await response.json() as { ok?: boolean; data?: T; error?: string; fields?: Record<string, string> }
  if (!response.ok || result.ok === false) {
    const fieldError = result.fields ? Object.values(result.fields)[0] : undefined
    throw new Error(fieldError ?? result.error ?? 'Permintaan tidak berhasil.')
  }
  return result.data as T
}

export default function MedicationManager() {
  const profiles = useApiResource<Profile[]>('/api/elderly')
  const [filterElderlyId, setFilterElderlyId] = useState('')
  const [formElderlyId, setFormElderlyId] = useState('')
  const targetElderlyId = formElderlyId || filterElderlyId || profiles.data?.[0]?.id || ''
  const medicationUrl = profiles.data?.length
    ? filterElderlyId
      ? `/api/medications?elderlyId=${encodeURIComponent(filterElderlyId)}`
      : '/api/medications'
    : null
  const medications = useApiResource<Medication[]>(medicationUrl)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoVersion, setPhotoVersion] = useState(0)
  const [pending, setPending] = useState<PendingMedication | null>(null)
  const [editingMedication, setEditingMedication] = useState<string | null>(null)
  const [editingSchedule, setEditingSchedule] = useState<string | null>(null)

  const selectedProfile = useMemo(() => profiles.data?.find((profile) => profile.id === filterElderlyId), [profiles.data, filterElderlyId])
  async function refresh() { medications.retry() }

  async function createMedication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const recipientElderlyId = String(form.get('elderlyId') || targetElderlyId)
    if (!recipientElderlyId) { setError('Pilih lansia penerima obat terlebih dahulu.'); return }
    const parsed = formSchema.safeParse({
      name: form.get('name'), dosage: form.get('dosage'), stock: form.get('stock'),
      time: form.get('time'), days: form.getAll('days'), instruction: form.get('instruction'),
    })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Periksa kembali isian.'); return }
    const file = form.get('photo')
    if (file instanceof File && file.size > 0 && (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024)) {
      setError('Foto harus JPG atau PNG dan ukurannya maksimal 2 MB.'); return
    }
    setBusy(true)
    let medicationId = ''
    try {
      const created = await send<{ id: string }>('/api/medications', 'POST', {
        elderlyId: recipientElderlyId, name: parsed.data.name, dosage: parsed.data.dosage,
        stockTablets: parsed.data.stock === '' ? null : Number(parsed.data.stock),
      })
      medicationId = created.id
      setPending({ id: created.id, name: parsed.data.name })
      if (file instanceof File && file.size > 0) {
        const photoData = new FormData(); photoData.set('file', file)
        await send(`/api/medications/${created.id}/package-photo`, 'POST', photoData)
      }
      await send('/api/schedules', 'POST', {
        medicationId: created.id, timeOfDay: parsed.data.time, instruction: parsed.data.instruction, daysOfWeek: parsed.data.days,
      })
      formElement.reset(); setPhotoVersion((value) => value + 1)
      setPending(null); setNotice('Obat dan jadwal berhasil ditambahkan.'); refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Obat belum berhasil disimpan.')
      if (medicationId) setNotice('Data obat sudah tersimpan. Selesaikan jadwalnya dari kartu “Perlu jadwal”.')
    } finally { setBusy(false) }
  }

  async function submitSchedule(event: FormEvent<HTMLFormElement>, medicationId: string, schedule?: Schedule) {
    event.preventDefault(); setError(''); setBusy(true)
    const form = new FormData(event.currentTarget)
    const parsed = formSchema.safeParse({
      name: 'valid', dosage: 'valid', stock: '', time: form.get('time'), days: form.getAll('days'), instruction: form.get('instruction'),
    })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Periksa kembali jadwal.'); setBusy(false); return }
    try {
      if (schedule && !window.confirm('Simpan perubahan jadwal ini?')) return
      await send(schedule ? `/api/schedules/${schedule.id}` : '/api/schedules', schedule ? 'PATCH' : 'POST', schedule ? {
        action: 'edit', timeOfDay: parsed.data.time, instruction: parsed.data.instruction, daysOfWeek: parsed.data.days,
      } : { medicationId, timeOfDay: parsed.data.time, instruction: parsed.data.instruction, daysOfWeek: parsed.data.days })
      setEditingSchedule(null); setPending(null); setNotice(schedule ? 'Perubahan jadwal disimpan.' : 'Jadwal berhasil ditambahkan.'); refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Jadwal tidak berhasil disimpan.') }
    finally { setBusy(false) }
  }

  async function updateMedication(event: FormEvent<HTMLFormElement>, medication: Medication) {
    event.preventDefault(); setError(''); setBusy(true)
    const form = new FormData(event.currentTarget)
    const nextElderlyId = String(form.get('elderlyId') || medication.elderlyId)
    const name = String(form.get('name') ?? '').trim(), dosage = String(form.get('dosage') ?? '').trim(), stockText = String(form.get('stock') ?? '')
    const parsed = formSchema.safeParse({ name, dosage, stock: stockText, time: '00:00', days: ['monday'], instruction: 'any' })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Periksa kembali isian.'); setBusy(false); return }
    const file = form.get('photo')
    if (file instanceof File && file.size > 0 && (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024)) {
      setError('Foto harus JPG atau PNG dan ukurannya maksimal 2 MB.'); setBusy(false); return
    }
    try {
      await send(`/api/medications/${medication.id}`, 'PATCH', { elderlyId: nextElderlyId, name, dosage, stockTablets: stockText === '' ? null : Number(stockText) })
      if (file instanceof File && file.size > 0) { const photoData = new FormData(); photoData.set('file', file); await send(`/api/medications/${medication.id}/package-photo`, 'POST', photoData) }
      window.dispatchEvent(new Event('ingatobat:notifications-changed'))
      setEditingMedication(null); setNotice('Data obat berhasil diperbarui.'); refresh()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Perubahan obat tidak berhasil disimpan.') }
    finally { setBusy(false) }
  }

  async function changeSchedule(schedule: Schedule, action: 'pause' | 'stop') {
    const title = action === 'pause' ? 'Jeda jadwal ini? Jadwal tidak akan muncul sebagai pengingat selama dijeda.' : 'Hentikan jadwal ini? Jadwal tidak akan aktif lagi.'
    if (!window.confirm(title)) return
    setError(''); setBusy(true)
    try { await send(`/api/schedules/${schedule.id}`, 'PATCH', { action }); setNotice(action === 'pause' ? 'Jadwal dijeda.' : 'Jadwal dihentikan.'); refresh() }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Perubahan jadwal tidak berhasil.') }
    finally { setBusy(false) }
  }

  if (profiles.loading) return <div className="page-stack"><Lead /><LoadingState label="Memuat profil lansia…" /></div>
  if (profiles.error) return <div className="page-stack"><Lead /><ErrorState description={profiles.error} action={{ label: 'Coba lagi', onClick: profiles.retry }} /></div>
  if (!profiles.data?.length) return <div className="page-stack"><Lead /><EmptyState title="Tambahkan profil lansia terlebih dahulu" description="Obat dan jadwal harus terhubung ke profil lansia yang dapat diakses keluarga." /><Link className="workspace-primary-action" href="/profil-lansia">Buka profil lansia</Link></div>

  return <div className="page-stack">
    <Lead />
    {error && <p className="workspace-form__error" role="alert">{error}</p>}{notice && <p className="workspace-form__success" role="status">{notice}</p>}

    <section className="workspace-panel">
      <div className="workspace-panel__heading"><div><span className="app-eyebrow">TAMBAH PERAWATAN</span><h3>Obat dan jadwal baru</h3></div></div>
      <form className="workspace-form" onSubmit={createMedication}>
        <Field label="Diberikan untuk (Lansia)" className="recipient-field">
          <InlineDropdown name="elderlyId" options={profiles.data.map((profile) => ({ id: profile.id, name: profile.name }))} value={targetElderlyId} onChange={setFormElderlyId} label="Pilih lansia penerima obat" />
        </Field>
        <Field label="Nama obat"><input name="name" required maxLength={100} placeholder="Contoh: Amlodipine" /></Field>
        <Field label="Dosis"><input name="dosage" required maxLength={50} placeholder="Contoh: 1 tablet 5 mg" /></Field>
        <Field label="Jumlah tablet"><input name="stock" type="number" min="0" step="1" placeholder="Opsional" /><small>Kosongkan jika stok tidak dicatat. Peringatan muncul pada 20 tablet atau kurang.</small></Field>
        <Field label="Aturan makan"><InlineDropdown name="instruction" options={instructionOptions} defaultValue="any" label="Pilih aturan makan" /></Field>
        <Field label="Jam minum"><input name="time" type="time" required /></Field>
        <PackagePhotoUpload key={photoVersion} name="photo" />
        <div className="workspace-field workspace-days"><span>Hari berulang</span><div className="day-choice-list">{weekdays.map(([key, label]) => <label key={key}><input type="checkbox" name="days" value={key} /><span>{label}</span></label>)}</div></div>
        <button className="workspace-primary-action" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan obat dan jadwal'}</button>
      </form>
    </section>

    <section className="workspace-section"><div className="workspace-section__heading"><div><span className="app-eyebrow">{selectedProfile?.name.toLocaleUpperCase('id-ID') ?? 'SEMUA LANSIA'}</span><h3>Obat dan jadwal aktif</h3></div>{profiles.data.length > 1 && <label className="profile-select"><span>Filter lansia</span><select value={filterElderlyId} onChange={(event) => { setFilterElderlyId(event.target.value); setPending(null) }}><option value="">Semua lansia</option>{profiles.data.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}</div>
      {pending && <article className="workspace-panel pending-schedule"><strong>{pending.name}</strong><p>Obat tersimpan, jadwal belum selesai dibuat.</p><ScheduleForm medicationId={pending.id} onSubmit={submitSchedule} busy={busy} /></article>}
      {medications.loading ? <LoadingState label="Memuat obat…" /> : medications.error ? <ErrorState description={medications.error} action={{ label: 'Coba lagi', onClick: medications.retry }} /> : !medications.data?.length && !pending ? <EmptyState title="Belum ada obat aktif" description="Tambahkan obat dan jadwal berulang lewat formulir di atas." /> : <div className="medicine-grid">{medications.data?.map((medicine) => <article className="medicine-tile medication-card" key={medicine.id}>
        <div className="medicine-tile__top"><span className="medicine-mark" aria-hidden="true">Rx</span><span className="medicine-recipient-pill">Untuk: {medicine.elderlyName}</span><span className="status-pill status-pill--taken">Aktif</span></div>
        <h2>{medicine.name}</h2><p>{medicine.dosage}</p>
        <div className="medicine-tile__meta"><span>Sisa stok tablet</span><strong>{medicine.remainingTablets === null ? 'Tidak dicatat' : `${medicine.remainingTablets}`}</strong></div>
        {medicine.photoUrl && <img className="medicine-package-photo" src={medicine.photoUrl} alt={`Kemasan ${medicine.name}`} />}
        <div className="medication-actions"><button type="button" className="workspace-secondary-action" onClick={() => setEditingMedication(editingMedication === medicine.id ? null : medicine.id)}>{editingMedication === medicine.id ? 'Tutup edit' : 'Edit obat'}</button><button type="button" className="workspace-text-action" onClick={() => setEditingSchedule(editingSchedule === `new:${medicine.id}` ? null : `new:${medicine.id}`)}>Tambah jam</button></div>
        {editingMedication === medicine.id && <form className="workspace-form medication-edit-form" onSubmit={(event) => updateMedication(event, medicine)}><Field label="Diberikan untuk (Lansia)" className="recipient-field"><InlineDropdown name="elderlyId" options={(profiles.data ?? []).map((profile) => ({ id: profile.id, name: profile.name }))} defaultValue={medicine.elderlyId} label="Pilih lansia penerima obat" /></Field><Field label="Nama obat"><input name="name" defaultValue={medicine.name} required /></Field><Field label="Dosis"><input name="dosage" defaultValue={medicine.dosage} required /></Field><Field label="Jumlah tablet"><input name="stock" type="number" min="0" step="1" defaultValue={medicine.stockTablets ?? ''} /><small>Peringatan stok muncul pada 20 tablet atau kurang.</small></Field><PackagePhotoUpload name="photo" currentPhoto={medicine.photoUrl} label="Ganti foto kemasan" /><button className="workspace-primary-action" disabled={busy}>Simpan perubahan obat</button></form>}
        <div className="medication-schedules">{medicine.schedules.map((schedule) => <div className="medication-schedule" key={schedule.id}>
          {editingSchedule === schedule.id ? <ScheduleForm schedule={schedule} medicationId={medicine.id} onSubmit={submitSchedule} onCancel={() => setEditingSchedule(null)} busy={busy} /> : <><div className="medication-schedule__heading"><strong>{schedule.timeOfDay}</strong><span>{instructionLabel(schedule.instruction)}</span></div><p>{weekdayLabels(schedule.daysOfWeek)}</p><div className="medication-actions"><button type="button" className="workspace-text-action" onClick={() => setEditingSchedule(schedule.id)}>Edit jadwal</button><button type="button" className="workspace-text-action" disabled={busy} onClick={() => changeSchedule(schedule, 'pause')}>Jeda</button><button type="button" className="workspace-text-action medication-stop" disabled={busy} onClick={() => changeSchedule(schedule, 'stop')}>Hentikan</button></div></>}
        </div>)}</div>
        {editingSchedule === `new:${medicine.id}` && <ScheduleForm medicationId={medicine.id} onSubmit={submitSchedule} busy={busy} />}
      </article>)}</div>}
    </section>
  </div>
}

function Lead() { return <section className="page-lead"><span className="app-eyebrow">PENGELOLAAN</span><h2>Obat dan jadwal</h2><p>Kelola obat, stok tablet, aturan makan, dan pengingat berulang keluarga.</p></section> }
function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) { return <label className={`workspace-field${className ? ` ${className}` : ''}`}><span>{label}</span>{children}</label> }
function InlineDropdown({ name, options, value, defaultValue, onChange, label }: { name: string; options: { id: string; name: string }[]; value?: string; defaultValue?: string; onChange?: (id: string) => void; label: string }) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [internalValue, setInternalValue] = useState(value ?? defaultValue ?? options[0]?.id ?? '')
  const selectedId = value ?? internalValue
  const selected = options.find((option) => option.id === selectedId)
  function choose(id: string) { setInternalValue(id); onChange?.(id); setOpen(false) }
  return <div className="elderly-dropdown">
    <input type="hidden" name={name} value={selectedId} />
    <button type="button" className="elderly-dropdown__trigger" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
      <span>{selected?.name ?? 'Pilih'}</span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5" /></svg>
    </button>
    {open && <div className="elderly-dropdown__options" id={listId} role="listbox" aria-label={label}>
      {options.map((option) => <button type="button" role="option" aria-selected={option.id === selectedId} className="elderly-dropdown__option" key={option.id} onClick={() => choose(option.id)}>{option.name}{option.id === selectedId && <span aria-hidden="true">✓</span>}</button>)}
    </div>}
  </div>
}
function ScheduleForm({ medicationId, schedule, onSubmit, onCancel, busy }: { medicationId: string; schedule?: Schedule; onSubmit: (event: FormEvent<HTMLFormElement>, medicationId: string, schedule?: Schedule) => void; onCancel?: () => void; busy: boolean }) {
  return <form className="workspace-form schedule-edit-form" onSubmit={(event) => onSubmit(event, medicationId, schedule)}>
    <Field label="Jam minum"><input name="time" type="time" defaultValue={schedule?.timeOfDay ?? ''} required /></Field>
    <Field label="Aturan makan"><InlineDropdown name="instruction" options={instructionOptions} defaultValue={schedule?.instruction ?? 'any'} label="Pilih aturan makan" /></Field>
    <div className="workspace-field workspace-days"><span>Hari berulang</span><div className="day-choice-list">{weekdays.map(([key, label]) => <label key={key}><input type="checkbox" name="days" value={key} defaultChecked={schedule?.daysOfWeek.includes(key)} /><span>{label}</span></label>)}</div></div>
    <div className="schedule-form-actions"><button className="workspace-primary-action" disabled={busy}>{schedule ? 'Simpan jadwal' : 'Tambah jadwal'}</button>{onCancel && <button type="button" className="workspace-secondary-action" onClick={onCancel}>Batal</button>}</div>
  </form>
}
function instructionLabel(value: Schedule['instruction']) { return value === 'before_meal' ? 'Sebelum makan' : value === 'after_meal' ? 'Sesudah makan' : 'Bebas aturan makan' }
function weekdayLabels(days: string[]) { return weekdays.filter(([key]) => days.includes(key)).map(([, label]) => label).join(', ') }
