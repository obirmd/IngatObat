'use client'

import { useEffect, useState, type ChangeEvent } from 'react'

type Result = { ok?: boolean; data?: { photoUrl: string }; error?: string }

export function ProfilePhotoUpload({ endpoint, currentPhoto, name, onUploaded }: { endpoint: string; currentPhoto?: string | null | undefined; name: string; onUploaded?: ((photoUrl: string) => void) | undefined }) {
  const [photo, setPhoto] = useState(currentPhoto ?? '')
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    setError('')
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setError('Format foto hanya JPG atau PNG.'); input.value = ''; return }
    if (file.size > 2 * 1024 * 1024) { setError('Ukuran foto maksimal 2 MB.'); input.value = ''; return }
    setPreview(URL.createObjectURL(file)); setBusy(true)
    const form = new FormData(); form.set('file', file)
    try {
      const response = await fetch(endpoint, { method: 'POST', body: form, credentials: 'same-origin' })
      const result = await response.json() as Result
      if (!response.ok || !result.data?.photoUrl) throw new Error(result.error ?? 'Foto belum berhasil disimpan.')
      setPhoto(result.data.photoUrl); setPreview(''); onUploaded?.(result.data.photoUrl)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Foto belum berhasil disimpan.')
    } finally { setBusy(false); input.value = '' }
  }

  return <div className="profile-photo-control">
    <div className="profile-avatar profile-avatar--photo">{preview || photo ? <img src={preview || photo} alt={`Foto profil ${name}`} /> : <span aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>}</div>
    <label className="workspace-secondary-action profile-photo-control__button">{busy ? 'Mengunggah…' : photo ? 'Ganti foto' : 'Tambah foto'}<input type="file" accept="image/jpeg,image/png" onChange={(event) => void upload(event)} disabled={busy} /></label>
    <small>JPG atau PNG · maksimal 2 MB</small>
    {error && <small className="workspace-field__error" role="alert">{error}</small>}
  </div>
}
