import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const acceptSchema = z.object({
  inviteCode: z.string().trim().regex(/^[A-Za-z0-9_-]{6,20}$/, 'Kode undangan tidak valid'),
}).strict()

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    if (session.role !== 'family') return NextResponse.json({ ok: false, error: 'Hanya akun keluarga yang dapat menerima undangan' }, { status: 403 })
    const parsed = acceptSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)

    const candidate = await prisma.familyLink.findUnique({ where: { inviteCode: parsed.data.inviteCode }, select: { id: true, elderlyId: true, invitedBy: true, status: true, userId: true, expiresAt: true } })
    if (!candidate) return NextResponse.json({ ok: false, error: 'Kode undangan tidak valid' }, { status: 404 })
    if (candidate.status !== 'pending' || candidate.userId !== null) return NextResponse.json({ ok: false, error: 'Undangan sudah digunakan atau tidak lagi aktif' }, { status: 409 })
    if (candidate.expiresAt && candidate.expiresAt <= new Date()) return NextResponse.json({ ok: false, error: 'Kode undangan sudah kedaluwarsa. Minta kode baru kepada pengundang.' }, { status: 410 })
    if (candidate.invitedBy === session.userId) return NextResponse.json({ ok: false, error: 'Pembuat undangan tidak dapat menerima undangannya sendiri' }, { status: 409 })

    const result = await prisma.$transaction(async (tx) => {
      // Serialize acceptances for the same elderly profile to enforce the 5-member limit under concurrency.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${candidate.elderlyId}, 0))`
      const invitation = await tx.familyLink.findUnique({ where: { id: candidate.id } })
      if (!invitation || invitation.status !== 'pending' || invitation.userId !== null) return { kind: 'used' as const }
      if (invitation.expiresAt && invitation.expiresAt <= new Date()) return { kind: 'expired' as const }
      const existingMember = await tx.familyLink.findFirst({ where: { elderlyId: candidate.elderlyId, userId: session.userId, status: 'active' }, select: { id: true } })
      if (existingMember) return { kind: 'already-linked' as const }
      const activeCount = await tx.familyLink.count({ where: { elderlyId: candidate.elderlyId, status: 'active' } })
      if (activeCount >= 5) return { kind: 'full' as const, activeCount }
      const updated = await tx.familyLink.updateMany({
        where: { id: invitation.id, status: 'pending', userId: null },
        data: { userId: session.userId, status: 'active' },
      })
      if (!updated.count) return { kind: 'used' as const }
      const link = await tx.familyLink.findUniqueOrThrow({ where: { id: invitation.id }, include: { elderly: { select: { id: true, name: true } } } })
      return { kind: 'accepted' as const, link }
    })

    if (result.kind === 'full') return NextResponse.json({ ok: false, error: 'Undangan ditolak: lansia sudah memiliki 5 anggota keluarga aktif', activeCount: result.activeCount }, { status: 409 })
    if (result.kind === 'expired') return NextResponse.json({ ok: false, error: 'Kode undangan sudah kedaluwarsa. Minta kode baru kepada pengundang.' }, { status: 410 })
    if (result.kind === 'already-linked') return NextResponse.json({ ok: false, error: 'Akun Anda sudah terhubung dengan lansia ini' }, { status: 409 })
    if (result.kind === 'used') return NextResponse.json({ ok: false, error: 'Undangan sudah digunakan atau tidak lagi aktif' }, { status: 409 })
    return NextResponse.json({ ok: true, data: result.link })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return NextResponse.json({ ok: false, error: 'Akun Anda sudah terhubung dengan lansia ini' }, { status: 409 })
    return internalError('family-links.accept', error)
  }
}
