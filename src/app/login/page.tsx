import Link from 'next/link'
import { AuthForm } from '@/components/auth/AuthForm'

export default function LoginPage({ searchParams }: { searchParams?: { next?: string; google_error?: string } }) {
  const nextPath = safeInternalPath(searchParams?.next)
  return <AuthPageShell mode="login"><AuthForm mode="login" {...(searchParams?.google_error ? { initialGoogleError: searchParams.google_error } : {})} {...(nextPath ? { nextPath } : {})} /></AuthPageShell>
}

function AuthPageShell({ children, mode }: { children: React.ReactNode; mode: 'login' | 'register' }) {
  return <main className="auth-page">
    <section className="auth-aside">
      <Link href="/" className="auth-brand"><span className="auth-brand__mark" aria-hidden="true"><img src="/uploads/logo-ingatobat.webp" alt="" /></span><span>IngatObat</span></Link>
      <div className="auth-aside__message"><span className="auth-kicker">{mode === 'login' ? 'MASUK KE AKUN' : 'BUAT AKUN'}</span><h1>Catatan obat untuk keluarga dan lansia.</h1><p>Masuk untuk melihat jadwal obat dan informasi yang terhubung dengan akun Anda.</p></div>
      <span className="auth-aside__foot">Pengingat dan catatan minum obat · © 2026 IngatObat</span>
    </section>
    <section className="auth-main"><div className="auth-card">{children}</div></section>
  </main>
}

function safeInternalPath(value: string | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return undefined
  const protectedPaths = ['/dashboard', '/obat', '/jadwal', '/profil-lansia', '/kepatuhan', '/notifikasi', '/pengingat']
  if (!protectedPaths.some((path) => value === path || value.startsWith(`${path}/`) || value.startsWith(`${path}?`))) return undefined
  return value
}
