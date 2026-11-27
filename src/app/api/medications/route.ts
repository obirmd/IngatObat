import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { canAccessElderly, getAccessibleElderlyIds } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const medicationSchema = z.object({
  elderlyId: z.string().uuid(),
  name: z.string().trim().min(1, 'Nama wajib diisi').max(100),
  dosage: z.string().trim().min(1, 'Dosis wajib diisi').max(50),
  stockTablets: z.number().int().min(0).nullable().optional(),
}).strict()
const medicationQuerySchema = z.object({ elderlyId: z.string().uuid('elderlyId harus UUID').optional() }).strict()

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) {
      return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    }
    const parsed = medicationSchema.safeParse(await request.json())
    if (!parsed.success) {
      return validationError(parsed.error.issues)
    }
    const { elderlyId, ...data } = parsed.data
    if (!(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', elderlyId))) {
      return NextResponse.json({ ok: false, error: 'Lansia tidak ditemukan atau tidak dapat diakses' }, { status: 403 })
    }
    const medication = await prisma.medication.create({
      data: {
        elderlyId,
        name: data.name,
        dosage: data.dosage,
        ...(data.stockTablets !== undefined ? { stockTablets: data.stockTablets } : {}),
      },
      include: { elderly: { select: { name: true } } },
    })
    return NextResponse.json({ ok: true, data: { ...medication, elderlyName: medication.elderly.name } }, { status: 201 })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('medications.create', error)
  }
}

export async function GET(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const query = medicationQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return validationError(query.error.issues)
    const elderlyId = query.data.elderlyId
    const accessibleIds = await getAccessibleElderlyIds(session.userId, session.role as 'family' | 'elderly' | 'caregiver')
    const ids = elderlyId ? accessibleIds.filter((id) => id === elderlyId) : accessibleIds
    if (elderlyId && !ids.length) return NextResponse.json({ ok: false, error: 'Lansia tidak ditemukan atau tidak dapat diakses' }, { status: 403 })
    const medications = await prisma.medication.findMany({
      where: { elderlyId: { in: ids }, schedules: { some: { active: true } } },
      include: {
        elderly: { select: { name: true } },
        schedules: { where: { active: true } },
        logs: { where: { status: 'taken' }, select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({ ok: true, data: medications.map(({ logs, stockTablets, elderly, ...medication }) => ({
      ...medication,
      elderlyName: elderly.name,
      remainingTablets: stockTablets === null ? null : Math.max(0, stockTablets - logs.length),
    })) })
  } catch (error) {
    return internalError('medications.list', error)
  }
}
