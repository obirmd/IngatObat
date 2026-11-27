import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { OAuth2Client } from 'google-auth-library'
import { z } from 'zod'
import { hash } from 'bcryptjs'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { setSessionCookie } from '@/lib/auth'
import { internalError } from '@/lib/apiErrors'

const stateCookie = 'ingatobat_google_oauth'
const stateSchema = z.object({
  oauthState: z.string().min(32).max(100),
  nonce: z.string().min(32).max(100),
  codeVerifier: z.string().min(43).max(128),
  mode: z.enum(['login', 'register']),
  role: z.enum(['family', 'caregiver']).nullable(),
  next: z.string().nullable(),
  createdAt: z.number().int(),
}).strict()

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const cookieValue = cookies().get(stateCookie)?.value
  const parsedState = readState(cookieValue)
  if (!parsedState || requestUrl.searchParams.get('state') !== parsedState.oauthState || Date.now() - parsedState.createdAt > 10 * 60 * 1000) {
    return redirectWithError(requestUrl, 'login', null, 'invalid_state')
  }
  const flow = parsedState
  if (requestUrl.searchParams.has('error')) return redirectWithError(requestUrl, flow.mode, flow.next, 'cancelled')
  const code = requestUrl.searchParams.get('code')
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  const secret = process.env.SESSION_SECRET
  if (!code || !clientId || !clientSecret || !secret) return redirectWithError(requestUrl, flow.mode, flow.next, 'temporarily_unavailable')

  try {
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || new URL('/api/auth/google/callback', requestUrl).toString()
    const client = new OAuth2Client(clientId, clientSecret, redirectUri)
    const { tokens } = await client.getToken({ code, codeVerifier: flow.codeVerifier })
    if (!tokens.id_token) return redirectWithError(requestUrl, flow.mode, flow.next, 'invalid_credential')
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId })
    const identity = ticket.getPayload()
    if (!identity?.sub || !identity.email || identity.email_verified !== true || identity.nonce !== flow.nonce) {
      return redirectWithError(requestUrl, flow.mode, flow.next, 'invalid_credential')
    }

    const email = identity.email.trim().toLowerCase()
    let user = await prisma.user.findUnique({ where: { googleId: identity.sub } })
    if (!user) {
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) {
        if (existing.googleId && existing.googleId !== identity.sub) return redirectWithError(requestUrl, flow.mode, flow.next, 'account_link_required')
        if (!trustedGoogleEmail(email, identity.hd)) return redirectWithError(requestUrl, flow.mode, flow.next, 'account_link_required')
        user = await prisma.user.update({ where: { id: existing.id }, data: { googleId: identity.sub } })
      } else {
        if (flow.mode === 'login') return redirectWithError(requestUrl, flow.mode, flow.next, 'account_not_found')
        const role = flow.role
        if (!role) return redirectWithError(requestUrl, 'register', null, 'invalid_request')
        const displayName = identity.name?.trim().slice(0, 100) || email.split('@')[0].slice(0, 100)
        const randomPassword = randomBytes(48).toString('base64url')
        user = await prisma.user.create({ data: {
          email,
          name: displayName,
          phone: '',
          passwordHash: await hash(randomPassword, 12),
          role,
          googleId: identity.sub,
        } })
      }
    }

    const destination = flow.mode === 'login' && flow.next ? new URL(flow.next, requestUrl) : new URL('/dashboard', requestUrl)
    const response = NextResponse.redirect(destination)
    setSessionCookie(response, user.id, user.role)
    clearOAuthCookie(response)
    return response
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return redirectWithError(requestUrl, flow.mode, flow.next, 'account_link_required')
    }
    console.error('[auth.google.callback] OAuth callback failed:', error instanceof Error ? error.message : 'unknown error')
    return redirectWithError(requestUrl, flow.mode, flow.next, 'temporarily_unavailable')
  }
}

function readState(value?: string) {
  if (!value) return null
  const separator = value.lastIndexOf('.')
  if (separator < 1) return null
  const encoded = value.slice(0, separator)
  const signature = value.slice(separator + 1)
  const secret = process.env.SESSION_SECRET
  if (!secret) return null
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url')
  const actualBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return null
  try {
    const payload = stateSchema.safeParse(JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')))
    return payload.success ? payload.data : null
  } catch { return null }
}

function trustedGoogleEmail(email: string, hostedDomain?: string) {
  return email.endsWith('@gmail.com') || Boolean(hostedDomain?.trim())
}

function redirectWithError(requestUrl: URL, mode: 'login' | 'register', next: string | null, code: string) {
  const destination = new URL(`/${mode}`, requestUrl)
  destination.searchParams.set('google_error', code)
  if (mode === 'login' && next) destination.searchParams.set('next', next)
  const response = NextResponse.redirect(destination)
  clearOAuthCookie(response)
  return response
}

function clearOAuthCookie(response: NextResponse) {
  response.cookies.set(stateCookie, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth/google',
    maxAge: 0,
  })
}
