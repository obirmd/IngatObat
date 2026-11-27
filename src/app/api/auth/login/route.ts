import { NextResponse } from 'next/server'
import { compare } from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { setSessionCookie } from '@/lib/auth'
import { z } from 'zod'
import { apiError, internalError, invalidJsonError, validationError } from '@/lib/apiErrors'
import { clearLoginFailures, isLoginRateLimited, recordLoginFailure } from '@/lib/loginRateLimit'

const loginSchema = z.object({
  email: z.string().trim().email('Email tidak valid').max(255),
  password: z.string().min(1, 'Password wajib diisi').max(128),
  role: z.enum(['family', 'elderly', 'caregiver'], { error: 'Role tidak valid' }),
}).strict()

export async function POST(request: Request) {
  try {
    const rate = isLoginRateLimited(request)
    if (rate.limited) {
      const response = apiError('Terlalu banyak percobaan login. Coba lagi nanti.', 429, 'RATE_LIMITED')
      response.headers.set('Retry-After', String(rate.retryAfterSeconds))
      return response
    }
    const parsed = loginSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const { email, password, role } = parsed.data

    // Look up user by email
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      recordLoginFailure(request)
      return apiError('Email, password, atau role salah', 401, 'INVALID_CREDENTIALS')
    }

    // Validate password
    const passwordMatch = await compare(password, user.passwordHash)
    if (!passwordMatch) {
      recordLoginFailure(request)
      return apiError('Email, password, atau role salah', 401, 'INVALID_CREDENTIALS')
    }

    // Validate role matches
    if (user.role !== role) {
      recordLoginFailure(request)
      return apiError('Email, password, atau role salah', 401, 'INVALID_CREDENTIALS')
    }

    // Create session cookie and return success
    const res = NextResponse.json({ ok: true, userId: user.id, role: user.role })
    setSessionCookie(res, user.id, user.role as 'family' | 'elderly' | 'caregiver')
    clearLoginFailures(request)
    return res
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('auth.login', error)
  }
}
