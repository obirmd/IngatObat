'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { SessionPayload } from '@/lib/auth'
import { ModeLansiaProvider, useModeLansia } from './ModeLansiaProvider'
import { usePolledNotifications } from '@/components/notifications/usePolledNotifications'

type Role = SessionPayload['role']
type NavIconName = 'dashboard' | 'medicine' | 'schedule' | 'profile' | 'adherence' | 'notifications' | 'reminder'
type NavItem = { href: string; label: string; shortLabel?: string; icon: NavIconName }

const familyNavigation: NavItem[] = [
  { href: '/dashboard', label: 'Ringkasan', icon: 'dashboard' },
  { href: '/obat', label: 'Obat', icon: 'medicine' },
  { href: '/jadwal', label: 'Jadwal', icon: 'schedule' },
  { href: '/profil-lansia', label: 'Profil lansia', icon: 'profile' },
  { href: '/kepatuhan', label: 'Kepatuhan', icon: 'adherence' },
  { href: '/notifikasi', label: 'Notifikasi', icon: 'notifications' },
]

const elderlyNavigation: NavItem[] = [
  { href: '/pengingat', label: 'Pengingat saya', icon: 'reminder' },
  { href: '/dashboard', label: 'Hari ini', icon: 'dashboard' },
  { href: '/obat', label: 'Obat saya', icon: 'medicine' },
  { href: '/jadwal', label: 'Jadwal saya', icon: 'schedule' },
  { href: '/notifikasi', label: 'Notifikasi saya', icon: 'notifications' },
  { href: '/profil-lansia', label: 'Profil saya', icon: 'profile' },
]

const roleNames: Record<Role, string> = { family: 'Keluarga', elderly: 'Lansia', caregiver: 'Caregiver' }

export function AppShell({ role, accountName, accountPhotoUrl, children }: { role: Role; accountName: string; accountPhotoUrl: string | null; children: React.ReactNode }) {
  return (
    <ModeLansiaProvider defaultEnabled={role === 'elderly'}>
      <ShellFrame role={role} accountName={accountName} accountPhotoUrl={accountPhotoUrl}>{children}</ShellFrame>
    </ModeLansiaProvider>
  )
}

function ShellFrame({ role, accountName, accountPhotoUrl, children }: { role: Role; accountName: string; accountPhotoUrl: string | null; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [currentAccountPhoto, setCurrentAccountPhoto] = useState(accountPhotoUrl)
  const accountMenuRef = useRef<HTMLDetailsElement>(null)
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const firstMobileLinkRef = useRef<HTMLAnchorElement>(null)
  const { enabled, toggle } = useModeLansia()
  const { unreadCount } = usePolledNotifications()
  const navigation = role === 'elderly' ? elderlyNavigation : familyNavigation
  const activeItem = useMemo(() => navigation.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)), [navigation, pathname])
  const activeLabel = activeItem?.label ?? 'IngatObat'

  useEffect(() => {
    const onAccountPhotoUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ photoUrl?: string }>).detail
      if (detail?.photoUrl) setCurrentAccountPhoto(detail.photoUrl)
    }
    window.addEventListener('ingatobat:account-photo-updated', onAccountPhotoUpdated)
    return () => window.removeEventListener('ingatobat:account-photo-updated', onAccountPhotoUpdated)
  }, [])

  useEffect(() => {
    if (!mobileNavOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    firstMobileLinkRef.current?.focus()
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileNavOpen(false)
        mobileMenuButtonRef.current?.focus()
      }
    }
    function closeOnDesktop() {
      if (window.matchMedia('(min-width: 900px)').matches) setMobileNavOpen(false)
    }
    document.addEventListener('keydown', closeOnEscape)
    window.addEventListener('resize', closeOnDesktop)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('resize', closeOnDesktop)
    }
  }, [mobileNavOpen])

  useEffect(() => {
    function closeAccountMenu(event: PointerEvent) {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        accountMenuRef.current?.removeAttribute('open')
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') accountMenuRef.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', closeAccountMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeAccountMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  async function logout() {
    setLoggingOut(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      router.replace('/login')
      router.refresh()
    }
  }

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-nav-backdrop" type="button" aria-label="Tutup menu navigasi" onClick={() => { setMobileNavOpen(false); mobileMenuButtonRef.current?.focus() }} />}
      <aside className={`app-sidebar${mobileNavOpen ? ' is-open' : ''}`} id="app-sidebar" aria-label="Navigasi utama">
        <Link href="/dashboard" className="app-brand" aria-label="IngatObat, ke ringkasan" onClick={() => setMobileNavOpen(false)}>
          <span className="app-brand__mark" aria-hidden="true"><img src="/uploads/logo-ingatobat.webp" alt="" /></span>
          <span><strong>IngatObat</strong><small>Catatan minum obat</small></span>
        </Link>
        <p className="app-nav-label">MENU</p>
        <nav className="app-nav">
          {navigation.map((item, index) => <NavLink key={item.href} item={item} pathname={pathname} unreadCount={unreadCount} onNavigate={() => setMobileNavOpen(false)} linkRef={index === 0 ? firstMobileLinkRef : undefined} />)}
        </nav>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="app-header__leading">
            <button ref={mobileMenuButtonRef} className="mobile-menu-button" type="button" aria-label={mobileNavOpen ? 'Tutup menu' : 'Buka menu'} aria-expanded={mobileNavOpen} aria-controls="app-sidebar" onClick={() => setMobileNavOpen((open) => !open)}>
              <MenuIcon open={mobileNavOpen} />
            </button>
            <Link className="app-header__title app-header__title-link" href={activeItem?.href ?? '/dashboard'}><h1>{activeLabel}</h1><span className="app-header__brand-name">Ingat<span>Obat</span></span></Link>
          </div>
          <div className="app-header__controls">
            <label className="mode-toggle">
              <span className="mode-toggle__copy"><strong>Mode Lansia</strong><small>Perbesar teks dan tombol</small></span>
              <input type="checkbox" checked={enabled} onChange={toggle} aria-label="Aktifkan Mode Lansia" />
              <span className="mode-toggle__track" aria-hidden="true"><span /></span>
            </label>
            <details className="account-menu" ref={accountMenuRef}>
              <summary className="account-menu__trigger" aria-label={`Akun ${roleNames[role]}, buka opsi profil`}>
                <span className="app-avatar" aria-hidden="true">{currentAccountPhoto ? <img src={currentAccountPhoto} alt="" /> : role === 'elderly' ? 'L' : role === 'caregiver' ? 'C' : 'K'}</span>
                <span className="account-menu__label"><strong>{accountName || `Akun ${roleNames[role]}`}</strong><small>{roleNames[role]} · Akses terverifikasi</small></span>
                <span className="account-menu__chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="account-menu__panel" onClick={() => accountMenuRef.current?.removeAttribute('open')}>
                <Link href="/akun">Edit profil akun</Link>
                <button type="button" onClick={logout} disabled={loggingOut}>{loggingOut ? 'Keluar…' : 'Keluar akun'}</button>
              </div>
            </details>
          </div>
        </header>
        <main className="app-content">{children}</main>
        <footer className="app-footer"><span>© 2026 IngatObat</span></footer>
      </div>
    </div>
  )
}

function MenuIcon({ open }: { open: boolean }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d={open ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} /></svg>
}

function NavLink({ item, pathname, compact = false, unreadCount = 0, onNavigate, linkRef }: { item: NavItem; pathname: string; compact?: boolean; unreadCount?: number; onNavigate?: () => void; linkRef?: React.Ref<HTMLAnchorElement> | undefined }) {
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
  const showBadge = item.href === '/notifikasi' && unreadCount > 0
  return <Link ref={linkRef} href={item.href} {...(onNavigate ? { onClick: onNavigate } : {})} aria-current={active ? 'page' : undefined} aria-label={showBadge ? `${item.label}, ${unreadCount} belum dibaca` : item.label} className={`app-nav__link${active ? ' is-active' : ''}${compact ? ' is-compact' : ''}`}><NavIcon name={item.icon} /><span>{item.shortLabel ?? item.label}</span>{showBadge && <span className="nav-unread-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}{active && <span className="app-nav__active-dot" aria-hidden="true" />}</Link>
}

function NavIcon({ name }: { name: NavIconName }) {
  const paths: Record<NavIconName, React.ReactNode> = {
    dashboard: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    medicine: <><path d="M8 4.5a4.95 4.95 0 0 1 7 0l4.5 4.5a4.95 4.95 0 0 1-7 7L8 11.5a4.95 4.95 0 0 1 0-7Z" /><path d="m9.5 13 7-7" /></>,
    schedule: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h3m-3 3h6" /></>,
    profile: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0M19 8v5m-2.5-2.5h5" /></>,
    adherence: <><path d="M4 19V5m0 14h16" /><path d="m7 15 4-4 3 2 5-6" /><path d="M16 7h3v3" /></>,
    notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></>,
    reminder: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2M5 3 3 5m16-2 2 2" /></>,
  }
  return <svg className="app-nav__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
