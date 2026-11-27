import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'

export default function RegisterPage({ searchParams }: { searchParams?: { google_error?: string } }) {
  return <main className="auth-page">
    <section className="auth-aside">
      <Link href="/" className="auth-brand"><span className="auth-brand__mark" aria-hidden="true"><img src="/uploads/logo-ingatobat.webp" alt="" /></span><span>IngatObat</span></Link>
      <div className="auth-aside__message"><span className="auth-kicker">AKUN INGATOBAT</span><h1>Atur akses keluarga untuk catatan obat.</h1><p>Buat akun keluarga atau caregiver untuk mengelola jadwal dan mengikuti catatan obat lansia yang terhubung.</p></div>
      <span className="auth-aside__foot">Akun lansia menggunakan akses yang disiapkan untuk profilnya. · © 2026 IngatObat</span>
    </section>
    <section className="auth-main"><div className="auth-card"><AuthForm mode="register" {...(searchParams?.google_error ? { initialGoogleError: searchParams.google_error } : {})} /></div></section>
  </main>
}
