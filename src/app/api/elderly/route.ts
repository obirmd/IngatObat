import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { canAccessElderly, getAccessibleElderlyIds } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const elderlySchema = z.object({
  namaLengkap: z
    .string()
    .min(3, 'Nama lengkap minimal 3 karakter')
    .max(100, 'Nama lengkap maksimal 100 karakter'),
  tanggalLahir: z.coerce
    .date()
    .refine((date) => date <= new Date(), 'Tanggal lahir harus sebelum hari ini'),
  allergies: z.string().nullable().optional(),
  doctorNote: z.string().nullable().optional(),
  emergencyPhone: z
    .string()
    .regex(/^[0-9+\s-]{10,20}$/, 'Format nomor darurat tidak valid')
    .nullable()
    .optional(),
}).strict()

const elderlyPatchSchema = z.object({
  elderlyId: z.string().uuid('ID lansia harus UUID'),
  namaLengkap: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(100, 'Nama lengkap maksimal 100 karakter').optional(),
  tanggalLahir: z.coerce.date().refine((date) => date <= new Date(), 'Tanggal lahir harus sebelum hari ini').optional(),
  allergies: z.string().nullable().optional(),
  doctorNote: z.string().nullable().optional(),
  emergencyPhone: z.string().regex(/^[0-9+\s-]{10,20}$/, 'Format nomor darurat tidak valid').nullable().optional(),
}).strict().refine((data) => Object.keys(data).some((key) => key !== 'elderlyId'), 'Pilih minimal satu data untuk diperbarui')

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) {
      return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    }

    const body = await request.json()
    const validation = elderlySchema.safeParse(body)
    if (!validation.success) {
      return validationError(validation.error.issues)
    }

    const { namaLengkap, tanggalLahir, allergies, doctorNote, emergencyPhone } = validation.data

    if (session.role === 'elderly') {
      const existing = await prisma.elderlyProfile.findFirst({
        where: { userId: session.userId },
      })
      if (existing) {
        return NextResponse.json(
          { ok: false, error: 'Profil lansia sudah ada untuk pengguna ini' },
          { status: 409 }
        )
      }
    }

    const elderly = await prisma.$transaction(async (tx) => {
      const profile = await tx.elderlyProfile.create({
        data: {
          userId: session.role === 'elderly' ? session.userId! : null,
          name: namaLengkap,
          birthDate: tanggalLahir,
          allergies: allergies ?? null,
          doctorNote: doctorNote ?? null,
          emergencyPhone: emergencyPhone ?? null,
          createdBy: session.userId,
        },
      })
      if (session.role !== 'elderly') {
        await tx.familyLink.create({ data: {
          elderlyId: profile.id,
          userId: session.userId!,
          invitedBy: session.userId!,
          inviteCode: randomBytes(12).toString('base64url'),
          status: 'active',
          relation: session.role === 'caregiver' ? 'caregiver' : 'keluarga',
        } })
      }
      return profile
    })

    return NextResponse.json({
      ok: true,
      data: {
        elderly: {
          id: elderly.id,
          name: elderly.name,
          birthDate: elderly.birthDate,
          allergies: elderly.allergies,
          doctorNote: elderly.doctorNote,
          emergencyPhone: elderly.emergencyPhone,
          createdBy: elderly.createdBy,
          createdAt: elderly.createdAt,
        },
        familyLinkStatus: session.role === 'elderly' ? 'not_linked' : 'active',
      },
    })
  } catch (error: unknown) {
    if (error instanceof SyntaxError) return invalidJsonError()
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { ok: false, error: 'Profil lansia sudah ada untuk pengguna ini' },
        { status: 409 }
      )
    }
    return internalError('elderly.create', error)
  }
}

export async function PATCH(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const parsed = elderlyPatchSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const { elderlyId, namaLengkap, tanggalLahir, allergies, doctorNote, emergencyPhone } = parsed.data
    const profile = await prisma.elderlyProfile.findUnique({ where: { id: elderlyId }, select: { id: true } })
    if (!profile || !(await canAccessElderly(session.userId, session.role, elderlyId))) {
      return NextResponse.json({ ok: false, error: 'Profil lansia tidak ditemukan atau tidak dapat diakses' }, { status: 404 })
    }
    const updated = await prisma.elderlyProfile.update({ where: { id: elderlyId }, data: {
      ...(namaLengkap !== undefined ? { name: namaLengkap } : {}),
      ...(tanggalLahir !== undefined ? { birthDate: tanggalLahir } : {}),
      ...(allergies !== undefined ? { allergies } : {}),
      ...(doctorNote !== undefined ? { doctorNote } : {}),
      ...(emergencyPhone !== undefined ? { emergencyPhone } : {}),
    } })
    return NextResponse.json({ ok: true, data: { elderly: updated }, message: 'Profil lansia berhasil diperbarui' })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('elderly.update', error)
  }
}

export async function GET() {
  try {
    const session = getSession()
    if (!session.userId || !session.role) {
      return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    }

    const accessibleIds = await getAccessibleElderlyIds(session.userId, session.role as 'family' | 'elderly' | 'caregiver')
    const elderlyProfiles = await prisma.elderlyProfile.findMany({
      where: { id: { in: accessibleIds } },
      orderBy: { createdAt: 'asc' },
    })

    const links = await prisma.familyLink.findMany({
      where: { userId: session.userId, status: 'active', elderlyId: { in: elderlyProfiles.map((e) => e.id) } },
      select: { elderlyId: true, status: true },
    })
    const statusByElderly = new Map(links.map((link) => [link.elderlyId, link.status]))

    return NextResponse.json({
      ok: true,
      data: elderlyProfiles.map((elderly) => ({
        id: elderly.id,
        name: elderly.name,
        birthDate: elderly.birthDate,
        allergies: elderly.allergies,
        doctorNote: elderly.doctorNote,
        emergencyPhone: elderly.emergencyPhone,
        createdBy: elderly.createdBy,
        createdAt: elderly.createdAt,
        familyLinkStatus: statusByElderly.get(elderly.id) ?? 'not_linked',
      })),
    })
  } catch (error: unknown) {
    return internalError('elderly.list', error)
  }
}
