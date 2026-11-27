'use client'

import { useEffect, useState, type ChangeEvent } from 'react'

const MAX_BYTES = 2 * 1024 * 1024

export function PackagePhotoUpload({ name, currentPhoto, label = 'Foto kemasan (opsional)' }: { name: string; currentPhoto?: string | null; label?: string }) {
  const [preview, setPreview] = useState<string | null>(null)
  const [validation, setValidation] = useState('')

  useEffect(() => () => {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview)
  }, [preview])

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    setValidation('')
    if (!file) { setPreview(null); return }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setValidation('Format foto hanya JPG atau PNG.')
      input.value = ''
      setPreview(null)
      return
    }
    if (file.size > MAX_BYTES) {
      setValidation('Ukuran foto maksimal 2 MB.')
      input.value = ''
      setPreview(null)
      return
    }
    setPreview(URL.createObjectURL(file))
  }

  const normalizedCurrent = currentPhoto?.startsWith('/public/uploads/') ? currentPhoto.replace(/^\/public/, '') : currentPhoto
  const imageSource = preview ?? (normalizedCurrent?.startsWith('/uploads/') ? normalizedCurrent : null)
  return <div className="package-photo-upload">
    <label className="workspace-field"><span>{label}</span><input name={name} type="file" accept="image/jpeg,image/png" onChange={selectFile} aria-invalid={Boolean(validation)} /><small>JPG atau PNG · maksimal 2 MB</small>{validation && <small className="workspace-field__error" role="alert">{validation}</small>}</label>
    {imageSource ? <div className="package-photo-preview"><img src={imageSource} alt="Pratinjau foto kemasan obat" /><span>{preview ? 'Pratinjau sebelum disimpan' : 'Foto kemasan saat ini'}</span></div> : <p className="package-photo-placeholder">Pratinjau kemasan akan muncul di sini setelah foto dipilih.</p>}
  </div>
}
