import { type NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual } from 'crypto'

// Type for decoded session payload
export type SessionPayload = {
  userId: string
  role: 'family' | 'elderly' | 'caregiver'
  exp: number
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14

// Valid roles for session validation
export const VALID_ROLES: ReadonlyArray<string> = ['family', 'elderly', 'caregiver']

// Session cookie name
const COOKIE_NAME = 'ingatobat_session'

// base64url encode: no padding, + → -, / → _
const base64urlEncode = (str: string): string =>
  Buffer.from(str).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

// base64url decode: add padding back, then decode
const base64urlDecode = (str: string): string => {
  let padded = str.replace(/-/g, '+').replace(/_/g, '/')
  while (padded.length % 4) padded += '='
  return Buffer.from(padded, 'base64').toString('utf-8')
}

// HMAC-SHA256 signature using SESSION_SECRET
const hmacSHA256 = (data: string, key: string): string =>
  createHmac('sha256', key).update(data).digest('base64url')

// Role validation type guard
const isValidRole = (value: unknown): value is 'family' | 'elderly' | 'caregiver' =>
  typeof value === 'string' && VALID_ROLES.includes(value)

// getSession: reads signed session cookie, decodes and validates role
export const getSession = (): { userId: string | null; role: SessionPayload['role'] | null } => {
  let encoded: string | undefined

  try {
    const cookieStore = cookies()
    encoded = cookieStore.get(COOKIE_NAME)?.value
  } catch {
    return { userId: null, role: null }
  }

  if (!encoded) {
    return { userId: null, role: null }
  }

  // Format: payload.base64url_sig
  const dotIndex = encoded.lastIndexOf('.')
  if (dotIndex === -1) {
    return { userId: null, role: null }
  }

  const payloadB64 = encoded.substring(0, dotIndex)
  const signature = encoded.substring(dotIndex + 1)

  // Verify HMAC signature from payload using SESSION_SECRET
  const secret = process.env.SESSION_SECRET
  if (!secret) {
    return { userId: null, role: null }
  }

  const expectedSig = hmacSHA256(payloadB64, secret)

  const sigBuf = Buffer.from(signature, 'utf-8')
  const expectedBuf = Buffer.from(expectedSig, 'utf-8')

  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return { userId: null, role: null }
  }

  // Decode payload
  let payloadStr: string
  try {
    payloadStr = base64urlDecode(payloadB64)
  } catch {
    return { userId: null, role: null }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(payloadStr)
  } catch {
    return { userId: null, role: null }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { userId: null, role: null }
  }

  const record = parsed as Record<string, unknown>
  const userId = record.userId
  const role = record.role

  const exp = record.exp
  if (
    typeof userId !== 'string' || userId.length === 0 ||
    !isValidRole(role) ||
    typeof exp !== 'number' || !Number.isInteger(exp) || exp <= Math.floor(Date.now() / 1000)
  ) {
    return { userId: null, role: null }
  }

  return { userId, role }
}

// requireSession: calls getSession() and throws 'Unauthenticated' if no valid session
export const requireSession = (): { userId: string; role: string } => {
  const session = getSession()
  if (!session.userId || !session.role) {
    throw new Error('Unauthenticated')
  }
  return { userId: session.userId, role: session.role }
}

// setSessionCookie: sets httpOnly, secure (in production), SameSite=lax cookie
export const setSessionCookie = (
  res: NextResponse,
  userId: string,
  role: 'family' | 'elderly' | 'caregiver'
): void => {
  const payload: SessionPayload = {
    userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  }
  const payloadB64 = base64urlEncode(JSON.stringify(payload))

  // Generate HMAC signature
  const secret = process.env.SESSION_SECRET
  if (!secret) {
    throw new Error('SESSION_SECRET is not configured')
  }

  const signature = hmacSHA256(payloadB64, secret)
  const cookieValue = `${payloadB64}.${signature}`

  const isProduction = process.env.NODE_ENV === 'production'

  res.cookies.set(COOKIE_NAME, cookieValue, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

// clearSessionCookie: clears session cookie by setting maxAge=0
export const clearSessionCookie = (res: NextResponse): void => {
  res.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}
