'use client'

import { FormEvent, useEffect, useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { ProfilePhotoUpload } from '@/components/forms/ProfilePhotoUpload'

type AccountProfile = { name: string; email: string; phone: string; role: string; photoUrl?: string | null }
type Envelope<T> = { ok?: boolean; data?: T; error?: string; fields?: Array<{ field: string; message: string }> }

export default function AccountProfilePage() {
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function loadProfile() {
    setLoading(true)
    try {
      const response = await fetch('/api/account/profile', { cache: 'no-store' })
      const body = await response.json() as Envelope<AccountProfile>
      if (!response.ok || !body.data) throw new Error(body.error ?? 'Profil akun belum dapat dimuat.')
      setProfile(body.data)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Profil akun belum dapat dimuat.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void loadProfile() }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile || saving) return
    setSaving(true); setError(''); setMessage('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.get('name'), email: form.get('email'), phone: form.get('phone') }),
      })
      const body = await response.json() as Envelope<AccountProfile>
      if (!response.ok || !body.data) throw new Error(body.fields?.map((field) => `${field.field}: ${field.message}`).join('. ') || body.error || 'Perubahan belum dapat disimpan.')
      setProfile(body.data); setMessage('Profil akun berhasil diperbarui.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Perubahan belum dapat disimpan.')
    } finally { setSaving(false) }
  }

  return <div className="page-stack">
    <section className="page-lead"><span className="app-eyebrow">PENGATURAN AKUN</span><h2>Edit profil akun</h2><p>Perbarui nama, email, dan nomor telepon yang terdaftar pada akun IngatObat.</p></section>
    {loading ? <LoadingState label="Memuat profil akun…" /> : error && !profile ? <ErrorState description={error} action={{ label: 'Coba lagi', onClick: () => void loadProfile() }} /> : !profile ? <EmptyState title="Profil akun tidak tersedia" description="Silakan coba muat ulang halaman." /> : <form className="account-profile-form" onSubmit={save}>
      <ProfilePhotoUpload endpoint="/api/account/profile/photo" currentPhoto={profile.photoUrl} name={profile.name} onUploaded={(photoUrl) => { setProfile((current) => current ? { ...current, photoUrl } : current); window.dispatchEvent(new CustomEvent('ingatobat:account-photo-updated', { detail: { photoUrl } })) }} />
      <label className="workspace-field"><span>Nama terdaftar</span><input name="name" defaultValue={profile.name} required minLength={3} maxLength={100} autoComplete="name" /></label>
      <label className="workspace-field"><span>Email</span><input name="email" type="email" defaultValue={profile.email} required maxLength={255} autoComplete="email" /></label>
      <label className="workspace-field"><span>Nomor telepon</span><input name="phone" type="tel" defaultValue={profile.phone} maxLength={20} autoComplete="tel" placeholder="Contoh: 081234567890" /></label>
      <p className="account-profile-form__role">Jenis akun: <strong>{profile.role === 'family' ? 'Keluarga' : profile.role === 'elderly' ? 'Lansia' : 'Caregiver'}</strong></p>
      {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}
      <button className="workspace-primary-action" type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>
    </form>}
  </div>
}
