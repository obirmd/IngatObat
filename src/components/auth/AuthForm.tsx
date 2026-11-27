'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { z } from 'zod'

type Mode = 'login' | 'register'
type Role = 'family' | 'elderly' | 'caregiver'
type FieldErrors = Record<string, string>
type ApiResponse = { ok?: boolean; role?: Role; error?: string; fields?: { field: string; message: string }[] }

const loginSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid').max(255, 'Email maksimal 255 karakter'),
  password: z.string().min(1, 'Kata sandi wajib diisi').max(128, 'Kata sandi maksimal 128 karakter'),
  role: z.enum(['family', 'elderly', 'caregiver'], { error: 'Pilih jenis akun' }),
}).strict()

const registerSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 karakter').max(100, 'Nama maksimal 100 karakter'),
  email: z.string().email('Masukkan alamat email yang valid').max(255, 'Email maksimal 255 karakter'),
  phone: z.string().max(20, 'Nomor telepon maksimal 20 karakter').regex(/^[0-9+\s-]{10,20}$/, 'Masukkan nomor telepon 10–20 karakter'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
  role: z.enum(['family', 'caregiver'], { error: 'Pilih jenis akun' }),
}).strict()

const dashboardByRole: Record<Role, string> = { family: '/dashboard', elderly: '/dashboard', caregiver: '/dashboard' }

export function AuthForm({ mode, nextPath, initialGoogleError }: { mode: Mode; nextPath?: string; initialGoogleError?: string }) {
  const router = useRouter()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const isRegister = mode === 'register'
  const googleError = googleErrorMessage(initialGoogleError)

  function startGoogle() {
    const params = new URLSearchParams({ mode })
    if (isRegister) {
      const form = document.querySelector<HTMLFormElement>('.auth-form')
      const role = new FormData(form ?? undefined).get('role')
      if (role === 'family' || role === 'caregiver') params.set('role', role)
    }
    if (!isRegister && isInternalPath(nextPath)) params.set('next', nextPath)
    setGoogleBusy(true)
    window.location.assign(`/api/auth/google/start?${params.toString()}`)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrors({})
    setFormError('')
    const formData = new FormData(event.currentTarget)
    const values = Object.fromEntries(formData.entries())
    const parsed = (isRegister ? registerSchema : loginSchema).safeParse(values)
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {}
      parsed.error.issues.forEach((issue) => {
        const field = String(issue.path[0] ?? 'form')
        if (!fieldErrors[field]) fieldErrors[field] = issue.message
      })
      setErrors(fieldErrors)
      return
    }

    setBusy(true)
    try {
      const response = await fetch(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(parsed.data),
      })
      const result = await response.json() as ApiResponse
      if (!response.ok || !result.ok) {
        if (isRegister && response.status === 409 && result.error) setErrors({ email: result.error })
        if (result.fields?.length) {
          const fieldErrors: FieldErrors = {}
          result.fields.forEach(({ field, message }) => { if (!fieldErrors[field]) fieldErrors[field] = message })
          setErrors(fieldErrors)
        }
        setFormError(result.error ?? 'Permintaan belum berhasil. Periksa data lalu coba lagi.')
        return
      }

      const role = result.role ?? String(formData.get('role')) as Role
      const target = isInternalPath(nextPath) && !isRegister ? nextPath : dashboardForRole(role)
      router.replace(target)
      router.refresh()
    } catch {
      setFormError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="auth-card__heading"><span className="auth-kicker">{isRegister ? 'REGISTRASI' : 'SELAMAT DATANG KEMBALI'}</span><h2>{isRegister ? 'Buat akun' : 'Masuk ke akun'}</h2><p>{isRegister ? 'Isi data berikut untuk mulai menggunakan IngatObat.' : 'Masuk untuk membuka dashboard IngatObat.'}</p></div>
    {googleError && <p className="auth-form__error auth-google-error" role="alert">{googleError}</p>}
    <form className="auth-form" onSubmit={submit} noValidate>
      {isRegister && <Field label="Nama lengkap" name="name" autoComplete="name" error={errors.name} />}
      <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      {isRegister && <Field label="Nomor telepon" name="phone" type="tel" autoComplete="tel" error={errors.phone} />}
      <Field label="Kata sandi" name="password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} error={errors.password} />
      <label className="auth-field"><span>Jenis akun</span><select name="role" defaultValue={isRegister ? 'family' : 'family'} aria-invalid={Boolean(errors.role)} aria-describedby={errors.role ? 'role-error' : undefined}>
        {isRegister ? <><option value="family">Keluarga</option><option value="caregiver">Caregiver</option></> : <><option value="family">Keluarga</option><option value="elderly">Lansia</option><option value="caregiver">Caregiver</option></>}
      </select>{errors.role && <small id="role-error" className="auth-field__error">{errors.role}</small>}</label>
      {formError && <p className="auth-form__error" role="alert">{formError}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Memproses…' : isRegister ? 'Buat akun' : 'Masuk'}</button>
    </form>
    <div className="auth-divider"><span>atau</span></div>
    <button className="google-auth-button" type="button" onClick={startGoogle} disabled={googleBusy || busy}><GoogleMark />{googleBusy ? 'Menghubungkan ke Google…' : isRegister ? 'Daftar dengan Google' : 'Masuk dengan Google'}</button>
    <p className="auth-switch">{isRegister ? 'Sudah memiliki akun?' : 'Belum memiliki akun?'} <Link href={isRegister ? '/login' : '/register'}>{isRegister ? 'Masuk' : 'Daftar'}</Link></p>
  </>
}

function Field({ label, name, type = 'text', autoComplete, error }: { label: string; name: string; type?: string; autoComplete: string; error?: string }) {
  const errorId = `${name}-error`
  return <label className="auth-field"><span>{label}</span><input name={name} type={type} autoComplete={autoComplete} required aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />{error && <small id={errorId} className="auth-field__error">{error}</small>}</label>
}

function isInternalPath(value: string | undefined): value is string {
  return Boolean(value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\'))
}

function dashboardForRole(role: Role): string {
  // /dashboard reads the signed session role and renders the matching app navigation.
  return dashboardByRole[role]
}

function googleErrorMessage(code?: string) {
  if (!code) return ''
  const messages: Record<string, string> = {
    not_configured: 'Login Google belum dikonfigurasi. Pengelola perlu mengisi Google OAuth Client ID dan Secret.',
    account_not_found: 'Akun Google ini belum terdaftar. Pilih “Daftar dengan Google” terlebih dahulu.',
    account_link_required: 'Email sudah memiliki akun. Masuk dengan email dan kata sandi untuk menggunakan akun tersebut.',
    cancelled: 'Proses Google dibatalkan. Anda dapat mencoba lagi kapan saja.',
    invalid_state: 'Permintaan login kedaluwarsa atau tidak valid. Coba mulai lagi.',
    invalid_credential: 'Identitas Google tidak dapat diverifikasi. Coba lagi.',
    invalid_request: 'Pilihan pendaftaran tidak valid. Muat ulang halaman dan coba lagi.',
    temporarily_unavailable: 'Login Google sedang tidak tersedia. Coba lagi sebentar.',
  }
  return messages[code] ?? messages.temporarily_unavailable
}

function GoogleMark() {
  return <svg aria-hidden="true" className="google-auth-button__mark" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.46-4.73 7.15l7.64 5.93c4.46-4.13 7.13-10.2 7.13-17.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.93 23.93 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.9l-7.64-5.93c-2.13 1.43-4.86 2.28-8.26 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
}
