import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { apiError, internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const profileSchema = z.object({
  name: z.string().trim().min(3, 'Nama minimal 3 karakter').max(100, 'Nama maksimal 100 karakter'),
  email: z.string().trim().email('Email tidak valid').max(255, 'Email maksimal 255 karakter').transform((value) => value.toLowerCase()),
  phone: z.string().trim().max(20, 'Telepon maksimal 20 karakter').refine((value) => value === '' || /^[0-9+\s-]{10,20}$/.test(value), 'Format telepon tidak valid'),
}).strict()

export async function GET() {
  try {
    const session = getSession()
    if (!session.userId) return apiError('Silakan login terlebih dahulu', 401, 'UNAUTHENTICATED')
    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, name: true, email: true, phone: true, role: true, photoUrl: true } })
    if (!user) return apiError('Akun tidak ditemukan', 404, 'NOT_FOUND')
    return NextResponse.json({ ok: true, data: user })
  } catch (error) {
    return internalError('account.profile.get', error)
  }
}

export async function PATCH(request: Request) {
  try {
    const session = getSession()
    if (!session.userId) return apiError('Silakan login terlebih dahulu', 401, 'UNAUTHENTICATED')
    let body: unknown
    try { body = await request.json() } catch { return invalidJsonError() }
    const parsed = profileSchema.safeParse(body)
    if (!parsed.success) return validationError(parsed.error.issues)

    const existing = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } })
    if (existing && existing.id !== session.userId) return apiError('Email sudah digunakan akun lain', 409, 'EMAIL_EXISTS', [{ field: 'email', message: 'Gunakan email lain' }])
    const user = await prisma.user.update({ where: { id: session.userId }, data: parsed.data, select: { id: true, name: true, email: true, phone: true, role: true, photoUrl: true } })
    return NextResponse.json({ ok: true, data: user, message: 'Profil akun berhasil diperbarui' })
  } catch (error) {
    return internalError('account.profile.update', error)
  }
}
