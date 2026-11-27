import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { canAccessElderly } from '@/lib/authorization'
import { prisma } from '@/lib/prisma'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const createSchema = z.object({
  elderlyId: z.string().uuid(),
  relation: z.string().trim().min(1, 'Hubungan wajib diisi').max(50),
}).strict()
const listSchema = z.object({ elderlyId: z.string().uuid('elderlyId harus UUID') }).strict()

export async function GET(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const query = listSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return validationError(query.error.issues)
    const { elderlyId } = query.data
    if (!(await canAccessElderly(session.userId, session.role, elderlyId))) return NextResponse.json({ ok: false, error: 'Lansia tidak ditemukan atau tidak dapat diakses' }, { status: 404 })

    const [members, invitations] = await Promise.all([
      prisma.familyLink.findMany({
        where: { elderlyId, status: 'active', userId: { not: null } },
        include: { user: { select: { id: true, name: true, photoUrl: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.familyLink.findMany({
        where: { elderlyId, invitedBy: session.userId, status: 'pending', expiresAt: { gt: new Date() } },
        select: { id: true, inviteCode: true, relation: true, createdAt: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ])
    return NextResponse.json({ ok: true, data: {
      members: members.filter((link) => link.user).map((link) => ({
        userId: link.user!.id,
        name: link.user!.name,
        photoUrl: link.user!.photoUrl,
        role: link.user!.role,
        relation: link.relation,
        since: link.createdAt,
      })),
      invitations,
      activeCount: members.length,
      activeLimit: 5,
    } })
  } catch (error) {
    return internalError('family-links.list', error)
  }
}

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const parsed = createSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const { elderlyId, relation } = parsed.data
    if (!(await canAccessElderly(session.userId, session.role, elderlyId))) return NextResponse.json({ ok: false, error: 'Lansia tidak ditemukan atau tidak dapat diakses' }, { status: 404 })

    const activeCount = await prisma.familyLink.count({ where: { elderlyId, status: 'active' } })
    if (activeCount >= 5) return NextResponse.json({ ok: false, error: 'Batas 5 anggota keluarga aktif untuk lansia ini sudah tercapai' }, { status: 409 })
    if (await prisma.familyLink.findFirst({ where: { elderlyId, invitedBy: session.userId, status: 'pending', expiresAt: { gt: new Date() } }, select: { id: true } })) {
      return NextResponse.json({ ok: false, error: 'Anda sudah memiliki undangan yang masih menunggu untuk lansia ini' }, { status: 409 })
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const inviteCode = randomBytes(12).toString('base64url')
      try {
        const invitation = await prisma.familyLink.create({
          data: { elderlyId, userId: null, invitedBy: session.userId, inviteCode, relation, status: 'pending', expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
          select: { id: true, elderlyId: true, inviteCode: true, relation: true, status: true, createdAt: true, expiresAt: true },
        })
        return NextResponse.json({ ok: true, data: invitation }, { status: 201 })
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error
      }
    }
    return NextResponse.json({ ok: false, error: 'Tidak dapat membuat kode undangan. Silakan coba lagi.' }, { status: 503 })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('family-links.create', error)
  }
}
