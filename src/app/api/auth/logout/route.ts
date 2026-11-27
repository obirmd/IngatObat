import { NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/auth'
import { internalError } from '@/lib/apiErrors'

export async function POST() {
  try {
    const res = NextResponse.json({ ok: true, message: 'Logged out' }, { status: 200 })
    clearSessionCookie(res)
    return res
  } catch (error) {
    return internalError('auth.logout', error)
  }
}
