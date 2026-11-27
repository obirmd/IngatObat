import { createHash, randomBytes, createHmac } from 'crypto'
import { NextResponse } from 'next/server'
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library'
import { z } from 'zod'

const stateCookie = 'ingatobat_google_oauth'
const flowSchema = z.object({
  mode: z.enum(['login', 'register']).default('login'),
  role: z.enum(['family', 'caregiver']).optional(),
  next: z.string().max(500).optional(),
}).strict()

export async function GET(request: Request) {
  const url = new URL(request.url)
  const flow = flowSchema.safeParse(Object.fromEntries(url.searchParams))
  const mode = flow.success ? flow.data.mode : 'login'
  if (!flow.success || (mode === 'register' && !flow.data.role)) return redirectError(url, mode, 'invalid_request')

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  const secret = process.env.SESSION_SECRET
  if (!clientId || !clientSecret || !secret || clientId.startsWith('replace-') || clientSecret.startsWith('replace-')) return redirectError(url, mode, 'not_configured')

  try {
    const redirectUri = process.env.GOOGLE_REDIRECT_URI?.trim() || new URL('/api/auth/google/callback', url).toString()
    const client = new OAuth2Client(clientId, clientSecret, redirectUri)
    const oauthState = randomBytes(32).toString('base64url')
    const nonce = randomBytes(32).toString('base64url')
    const codeVerifier = randomBytes(48).toString('base64url')
    const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url')
    const payload = {
      oauthState, nonce, codeVerifier, mode,
      role: mode === 'register' ? flow.data.role : null,
      next: mode === 'login' ? safeInternalPath(flow.data.next) : null,
      createdAt: Date.now(),
    }
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
    const signature = createHmac('sha256', secret).update(encoded).digest('base64url')
    const cookieValue = `${encoded}.${signature}`
    const authorizationUrl = client.generateAuthUrl({
      response_type: 'code',
      scope: ['openid', 'email', 'profile'],
      state: oauthState,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
      prompt: 'select_account',
    })
    const response = NextResponse.redirect(authorizationUrl)
    response.cookies.set(stateCookie, cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth/google',
      maxAge: 10 * 60,
    })
    return response
  } catch {
    return redirectError(url, mode, 'temporarily_unavailable')
  }
}

function safeInternalPath(value?: string) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  const allowed = ['/dashboard', '/obat', '/jadwal', '/profil-lansia', '/kepatuhan', '/notifikasi', '/pengingat']
  return allowed.some((path) => value === path || value.startsWith(`${path}/`) || value.startsWith(`${path}?`)) ? value : null
}

function redirectError(requestUrl: URL, mode: 'login' | 'register', code: string) {
  const response = NextResponse.redirect(new URL(`/${mode}?google_error=${encodeURIComponent(code)}`, requestUrl))
  response.cookies.set(stateCookie, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google', maxAge: 0 })
  return response
}
