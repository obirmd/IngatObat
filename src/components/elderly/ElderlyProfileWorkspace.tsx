'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { useApiResource } from '@/components/app/useApiResource'

type Profile = { id: string; name: string; birthDate: string; allergies: string | null; doctorNote: string | null; emergencyPhone: string | null; familyLinkStatus?: string }
type Role = 'family' | 'elderly' | 'caregiver'
type LinkData = {
  members: { userId: string; name: string; photoUrl: string | null; role: string; relation: string; since: string }[]
  invitations: { id: string; inviteCode: string; relation: string; expiresAt: string | null }[]
  activeCount: number
  activeLimit: number
}
type ApiResult<T> = { ok?: boolean; data?: T; error?: string; fields?: { field: string; message: string }[] }

const profileSchema = z.object({
  namaLengkap: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(100, 'Nama lengkap maksimal 100 karakter'),
  tanggalLahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal lahir wajib diisi'),
  allergies: z.string().max(5000, 'Alergi terlalu panjang'),
  doctorNote: z.string().max(5000, 'Catatan dokter terlalu panjang'),
  emergencyPhone: z.string().refine((value) => value === '' || /^[0-9+\s-]{10,20}$/.test(value), 'Nomor darurat harus 10–20 karakter'),
}).strict()

const inviteSchema = z.object({ relation: z.string().trim().min(1, 'Hubungan wajib diisi').max(50, 'Hubungan maksimal 50 karakter') }).strict()
const codeSchema = z.object({ inviteCode: z.string().trim().regex(/^[A-Za-z0-9_-]{6,20}$/, 'Kode undangan tidak valid') }).strict()

export function ElderlyProfileWorkspace({ role }: { role: Role }) {
  const router = useRouter()
  const { data: profiles, loading, error, retry } = useApiResource<Profile[]>('/api/elderly')
  const [selectedId, setSelectedId] = useState('')
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const pendingSelectRef = useRef<string | null>(null)
  const selected = profiles?.find((profile) => profile.id === selectedId) ?? profiles?.[0]
  const canAddElderly = role !== 'elderly'

  function finishProfileSave(id: string) {
    pendingSelectRef.current = id
    setEditingProfileId(null)
    setAdding(false)
    if (window.location.pathname !== '/profil-lansia') router.replace('/profil-lansia')
    retry()
  }

  useEffect(() => {
    if (!profiles?.length) return
    if (pendingSelectRef.current && profiles.some((profile) => profile.id === pendingSelectRef.current)) {
      setSelectedId(pendingSelectRef.current)
      pendingSelectRef.current = null
      return
    }
    if (!selectedId || !profiles.some((profile) => profile.id === selectedId)) setSelectedId(profiles[0].id)
  }, [profiles, selectedId])

  if (loading) return <div className="page-stack"><PageHeading /><LoadingState label="Memuat profil lansia…" /></div>
  if (error) return <div className="page-stack"><PageHeading /><ErrorState description={error} action={{ label: 'Coba lagi', onClick: retry }} /></div>

  return <div className="page-stack">
    <PageHeading action={canAddElderly && profiles?.length ? <button className="workspace-primary-action" type="button" onClick={() => { setAdding((value) => !value); setEditingProfileId(null) }}>{adding ? 'Tutup tambah lansia' : '+ Tambah lansia'}</button> : undefined} />
    {adding && <ProfileForm onSaved={finishProfileSave} onCancel={() => setAdding(false)} />}
    {profiles?.length ? <>
      {profiles.length > 1 && <label className="profile-select"><span>Pilih lansia ({profiles.length})</span><select value={selected?.id ?? ''} onChange={(event) => { setSelectedId(event.target.value); setEditingProfileId(null) }}>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}
      {selected && <>
        <ProfileDetails profile={selected} onEdit={() => { setEditingProfileId(selected.id); setAdding(false) }} editing={editingProfileId === selected.id} />
        {editingProfileId === selected.id && <ProfileForm key={`profile-edit-${selected.id}`} profile={selected} onSaved={finishProfileSave} onCancel={() => { setEditingProfileId(null); setAdding(false) }} />}
        <FamilyLinksPanel key={`family-links-${selected.id}`} elderlyId={selected.id} />
      </>}
    </> : <>
      <EmptyState title="Belum ada profil lansia" description="Tambahkan profil untuk mulai mencatat obat, jadwal, dan anggota pemantau." />
      <ProfileForm onSaved={finishProfileSave} />
    </>}
    {role === 'family' && <AcceptInvitationForm onAccepted={retry} />}
  </div>
}

function PageHeading({ action }: { action?: React.ReactNode }) {
  return <section className="page-lead page-lead--split"><div><span className="app-eyebrow">PROFIL DAN AKSES KELUARGA</span><h2>Profil lansia</h2><p>Kelola informasi kesehatan, tambah profil lansia, dan atur anggota keluarga yang memantau.</p></div>{action}</section>
}

function ProfileDetails({ profile, onEdit, editing }: { profile: Profile; onEdit: () => void; editing: boolean }) {
  return <article className="profile-card profile-card--workspace"><div className="profile-card__heading"><span className="profile-avatar" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase()}</span><div><span className="app-eyebrow">INFORMASI LANSIA</span><h2>{profile.name}</h2></div>{!editing && <button className="workspace-secondary-action" type="button" onClick={onEdit}>Edit profil</button>}</div><dl className="profile-details"><Detail label="Tanggal lahir" value={new Date(profile.birthDate).toLocaleDateString('id-ID')} /><Detail label="Alergi" value={profile.allergies || 'Belum dicatat'} /><Detail label="Catatan dokter" value={profile.doctorNote || 'Belum ada catatan'} /><Detail label="Nomor darurat" value={profile.emergencyPhone || 'Belum dicatat'} /></dl></article>
}

function Detail({ label, value }: { label: string; value: string }) { return <div><dt>{label}</dt><dd>{value}</dd></div> }

function ProfileForm({ profile, onSaved, onCancel }: { profile?: Profile; onSaved: (id: string) => void; onCancel?: () => void }) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({}); setFormError('')
    const form = new FormData(event.currentTarget)
    const parsed = profileSchema.safeParse({
      namaLengkap: form.get('namaLengkap'),
      tanggalLahir: form.get('tanggalLahir'),
      allergies: form.get('allergies') ?? '',
      doctorNote: form.get('doctorNote') ?? '',
      emergencyPhone: form.get('emergencyPhone') ?? '',
    })
    if (!parsed.success) { setFieldErrors(mapIssues(parsed.error.issues)); return }
    setBusy(true)
    const payload = {
      ...parsed.data,
      allergies: parsed.data.allergies || null,
      doctorNote: parsed.data.doctorNote || null,
      emergencyPhone: parsed.data.emergencyPhone || null,
    }
    let savedId: string | null = null
    try {
      const response = await fetch('/api/elderly', {
        method: profile ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile ? { elderlyId: profile.id, ...payload } : payload),
      })
      const result = await response.json() as ApiResult<{ elderly?: Profile }>
      if (!response.ok || !result.ok) {
        setFieldErrors(mapIssues(result.fields ?? []))
        setFormError(result.error ?? 'Profil belum dapat disimpan.')
        return
      }
      const id = result.data?.elderly?.id ?? profile?.id
      if (id) savedId = id
      else setFormError('Profil tersimpan, tetapi data profil tidak diterima. Muat ulang halaman untuk memeriksa perubahan.')
    } catch {
      setFormError('Tidak dapat terhubung ke server. Coba lagi.')
    } finally { setBusy(false) }
    if (savedId) onSaved(savedId)
  }

  return <section className="workspace-panel"><div className="workspace-panel__heading"><div><span className="app-eyebrow">{profile ? 'PERBARUI DATA' : 'PROFIL BARU'}</span><h3>{profile ? 'Edit informasi lansia' : 'Tambah profil lansia'}</h3></div>{onCancel && <button className="workspace-text-action" type="button" onClick={onCancel}>Batal</button>}</div>
    <form className="workspace-form" onSubmit={submit} noValidate>
      <Field name="namaLengkap" label="Nama lengkap" defaultValue={profile?.name ?? ''} error={fieldErrors.namaLengkap} />
      <Field name="tanggalLahir" label="Tanggal lahir" type="date" defaultValue={profile?.birthDate.slice(0, 10) ?? ''} error={fieldErrors.tanggalLahir} required />
      <Field name="allergies" label="Alergi" multiline defaultValue={profile?.allergies ?? ''} error={fieldErrors.allergies} hint="Kosongkan jika belum ada informasi." />
      <Field name="doctorNote" label="Catatan dokter" multiline defaultValue={profile?.doctorNote ?? ''} error={fieldErrors.doctorNote} />
      <Field name="emergencyPhone" label="Nomor darurat" type="tel" defaultValue={profile?.emergencyPhone ?? ''} error={fieldErrors.emergencyPhone} />
      {formError && <p className="workspace-form__error" role="alert">{formError}</p>}
      <button className="workspace-primary-action" disabled={busy} type="submit">{busy ? 'Menyimpan…' : profile ? 'Simpan perubahan' : 'Simpan profil'}</button>
    </form>
  </section>
}

function Field({ name, label, defaultValue, type = 'text', multiline = false, error, hint, required = false }: { name: string; label: string; defaultValue: string; type?: string; multiline?: boolean; error?: string; hint?: string; required?: boolean }) {
  const errorId = `${name}-error`
  return <label className="workspace-field"><span>{label}</span>{multiline ? <textarea name={name} defaultValue={defaultValue} rows={3} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} /> : <input name={name} type={type} defaultValue={defaultValue} required={required} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />}{hint && <small>{hint}</small>}{error && <small className="workspace-field__error" id={errorId}>{error}</small>}</label>
}

function FamilyLinksPanel({ elderlyId }: { elderlyId: string }) {
  const { data, loading, error, retry } = useApiResource<LinkData>(`/api/family-links?elderlyId=${encodeURIComponent(elderlyId)}`)
  const [relation, setRelation] = useState('keluarga')
  const [fieldError, setFieldError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')
  const pending = data?.invitations?.[0]

  async function createInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFieldError(''); setFormError('')
    const parsed = inviteSchema.safeParse({ relation })
    if (!parsed.success) { setFieldError(parsed.error.issues[0]?.message ?? 'Hubungan wajib diisi'); return }
    setBusy(true)
    try {
      const response = await fetch('/api/family-links', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ elderlyId, relation: parsed.data.relation }) })
      const result = await response.json() as ApiResult<{ inviteCode: string }>
      if (!response.ok || !result.ok) { setFormError(result.error ?? 'Undangan belum dapat dibuat.'); return }
      retry()
    } catch { setFormError('Tidak dapat terhubung ke server. Coba lagi.') }
    finally { setBusy(false) }
  }

  async function copyCode(code: string) {
    try { await navigator.clipboard.writeText(code); setCopied(code); window.setTimeout(() => setCopied(''), 1800) }
    catch { setFormError('Clipboard tidak tersedia. Salin kode secara manual.') }
  }

  return <section className="workspace-panel family-panel"><div className="workspace-panel__heading"><div><span className="app-eyebrow">AKSES KELUARGA</span><h3>Anggota pemantau</h3></div>{data && <span className="member-count">{data.activeCount} / {data.activeLimit} aktif</span>}</div>
    {loading ? <LoadingState label="Memuat anggota…" /> : error ? <ErrorState description={error} action={{ label: 'Coba lagi', onClick: retry }} /> : <>
      {data?.members.length ? <ul className="member-list">{data.members.map((member) => <li key={member.userId}><span className="member-avatar" aria-hidden="true">{member.photoUrl ? <img src={member.photoUrl} alt="" /> : member.name.slice(0, 1).toUpperCase()}</span><span className="member-list__name"><strong>{member.name}</strong><small>{member.relation} · {roleLabel(member.role)}</small></span><span className="member-active">Aktif</span></li>)}</ul> : <p className="family-empty-note">Belum ada anggota lain yang terhubung.</p>}
      {pending && <div className="invite-code-card"><div><span className="app-eyebrow">KODE UNDANGAN AKTIF</span><strong className="invite-code">{pending.inviteCode}</strong><small>{pending.relation}{pending.expiresAt ? ` · berlaku sampai ${new Date(pending.expiresAt).toLocaleDateString('id-ID')}` : ''}</small></div><button className="workspace-secondary-action" type="button" onClick={() => copyCode(pending.inviteCode)}>{copied === pending.inviteCode ? 'Tersalin' : 'Salin kode'}</button></div>}
      {data && data.activeCount < data.activeLimit && !pending && <form className="invite-form" onSubmit={createInvite} noValidate><label className="workspace-field"><span>Hubungan anggota</span><input value={relation} onChange={(event) => setRelation(event.target.value)} maxLength={50} placeholder="Contoh: anak" /></label>{fieldError && <small className="workspace-field__error">{fieldError}</small>}<p className="invite-help">Kode berlaku 7 hari. Anggota harus memiliki akun keluarga untuk menerimanya.</p>{formError && <p className="workspace-form__error" role="alert">{formError}</p>}<button className="workspace-primary-action" type="submit" disabled={busy}>{busy ? 'Membuat kode…' : 'Buat kode undangan'}</button></form>}
      {data && data.activeCount >= data.activeLimit && <p className="invite-help">Batas 5 anggota aktif sudah tercapai. Undangan baru tidak dapat dibuat saat ini.</p>}
    </>}
  </section>
}

function AcceptInvitationForm({ onAccepted }: { onAccepted: () => void }) {
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')
  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSuccess('')
    const parsed = codeSchema.safeParse({ inviteCode })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Kode undangan tidak valid'); return }
    setBusy(true)
    try {
      const response = await fetch('/api/family-links/accept', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data) })
      const result = await response.json() as ApiResult<{ elderly?: { name: string } }>
      if (!response.ok || !result.ok) { setError(result.error ?? 'Undangan belum dapat diterima.'); return }
      setInviteCode(''); setSuccess(`Anda terhubung dengan ${result.data?.elderly?.name ?? 'profil lansia'}.`); onAccepted()
    } catch { setError('Tidak dapat terhubung ke server. Coba lagi.') }
    finally { setBusy(false) }
  }
  return <section className="workspace-panel accept-panel"><div className="workspace-panel__heading"><div><span className="app-eyebrow">SUDAH PUNYA KODE</span><h3>Terima undangan keluarga</h3></div></div><form className="accept-form" onSubmit={accept} noValidate><label className="workspace-field"><span>Kode undangan</span><input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} autoComplete="off" /></label><button className="workspace-secondary-action" type="submit" disabled={busy}>{busy ? 'Memeriksa…' : 'Terima undangan'}</button></form>{error && <p className="workspace-form__error" role="alert">{error}</p>}{success && <p className="workspace-form__success" role="status">{success}</p>}</section>
}

function mapIssues(issues: readonly { field?: string; path?: PropertyKey[]; message: string }[]) {
  const result: Record<string, string> = {}
  for (const issue of issues) {
    const field = issue.field ?? issue.path?.map(String).join('.') ?? 'form'
    if (!result[field]) result[field] = issue.message
  }
  return result
}

function roleLabel(role: string) {
  if (role === 'caregiver') return 'Caregiver'
  if (role === 'elderly') return 'Lansia'
  return 'Keluarga'
}
