import { NextRequest, NextResponse } from 'next/server'

const COOKIE_NAME = 'ingatobat_session'
const VALID_ROLES = new Set(['family', 'elderly', 'caregiver'])

type Payload = { userId?: unknown; role?: unknown; exp?: unknown }

function decodeBase64Url(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0)).buffer as ArrayBuffer
}

async function verifySession(value: string | undefined) {
  if (!value) return null
  const separator = value.lastIndexOf('.')
  if (separator <= 0) return null
  const payloadPart = value.slice(0, separator)
  const signaturePart = value.slice(separator + 1)
  const secret = process.env.SESSION_SECRET
  if (!secret) return null

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    )
    const valid = await crypto.subtle.verify('HMAC', cryptoKey, decodeBase64Url(signaturePart), new TextEncoder().encode(payloadPart))
    if (!valid) return null
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadPart))) as Payload
    if (
      typeof payload.userId !== 'string' || payload.userId.length === 0 ||
      typeof payload.role !== 'string' || !VALID_ROLES.has(payload.role) ||
      typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)
    ) return null
    return { userId: payload.userId, role: payload.role }
  } catch {
    return null
  }
}

const isPublicApi = (pathname: string) =>
  pathname === '/api/health' || pathname === '/api/auth/login' || pathname === '/api/auth/register' ||
  pathname === '/api/auth/google/start' || pathname === '/api/auth/google/callback'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isApi = pathname.startsWith('/api/')
  if (isApi && isPublicApi(pathname)) return NextResponse.next()

  const protectedPage = /^\/(dashboard|profile|akun|profil-lansia|elderly|medications|obat)(\/|$)/.test(pathname)
  if (!isApi && !protectedPage) return NextResponse.next()

  const session = await verifySession(request.cookies.get(COOKIE_NAME)?.value)
  if (!session) {
    if (isApi) return NextResponse.json({ ok: false, error: 'Unauthenticated', code: 'UNAUTHENTICATED' }, { status: 401 })
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*', '/dashboard/:path*', '/profile/:path*', '/akun/:path*', '/profil-lansia/:path*', '/elderly/:path*', '/medications/:path*', '/obat/:path*'],
}
