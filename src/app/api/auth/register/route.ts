import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { setSessionCookie } from '@/lib/auth'
import bcryptjs from 'bcryptjs'
import { registerSchema } from './registerSchema'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validation = registerSchema.safeParse(body)

    if (!validation.success) {
      return validationError(validation.error.issues)
    }

    const { name, email, phone, password, role } = validation.data

    // Check duplicate email
    const existingUser = await prisma.user.findUnique({ where: { email } })
    if (existingUser) {
      return NextResponse.json({ ok: false, error: 'Email sudah terdaftar', code: 'EMAIL_EXISTS' }, { status: 409 })
    }

    // Hash password
    const passwordHash = await bcryptjs.hash(password, 12)

    // Create user
    const user = await prisma.user.create({
      data: { name, email, phone, passwordHash, role },
    })

    // Set session cookie and return success
    const res = NextResponse.json({
      ok: true,
      userId: user.id,
      role: user.role,
    })
    setSessionCookie(res, user.id, user.role as 'family' | 'caregiver')
    return res
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('auth.register', error)
  }
}
