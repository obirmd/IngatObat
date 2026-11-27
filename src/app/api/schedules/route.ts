import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { canAccessElderly } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
const scheduleSchema = z.object({
  medicationId: z.string().uuid(),
  timeOfDay: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Gunakan format HH:mm'),
  instruction: z.enum(['before_meal', 'after_meal', 'any']),
  daysOfWeek: z.array(z.enum(days)).min(1).refine((value) => new Set(value).size === value.length, 'Hari tidak boleh duplikat'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
}).strict().refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, { path: ['endDate'], message: 'Tanggal akhir harus setelah tanggal mulai' })

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const parsed = scheduleSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const data = parsed.data
    const medication = await prisma.medication.findUnique({ where: { id: data.medicationId }, select: { id: true, elderlyId: true } })
    if (!medication || !(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', medication.elderlyId))) return NextResponse.json({ ok: false, error: 'Obat tidak ditemukan atau tidak dapat diakses' }, { status: 404 })

    const conflict = await prisma.medicationSchedule.findFirst({ where: { medicationId: data.medicationId, timeOfDay: data.timeOfDay, active: true }, select: { id: true } })
    if (conflict) return NextResponse.json({ ok: false, error: 'Sudah ada jadwal aktif pada waktu tersebut untuk obat ini' }, { status: 409 })

    const schedule = await prisma.$transaction(async (tx) => {
      const created = await tx.medicationSchedule.create({ data: {
        medicationId: data.medicationId, timeOfDay: data.timeOfDay, instruction: data.instruction,
        daysOfWeek: data.daysOfWeek, active: true,
        ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
        ...(data.endDate !== undefined ? { endDate: data.endDate } : {}),
      } })
      const fields: Array<[string, unknown]> = [['medicationId', data.medicationId], ['timeOfDay', data.timeOfDay], ['instruction', data.instruction], ['daysOfWeek', data.daysOfWeek], ['active', true], ['startDate', data.startDate ?? null], ['endDate', data.endDate ?? null]]
      await tx.scheduleChangeHistory.createMany({ data: fields.map(([field, value]) => ({ scheduleId: created.id, changedBy: session.userId!, field, oldValue: null, newValue: value == null ? null : JSON.stringify(value) })) })
      return created
    })
    return NextResponse.json({ ok: true, data: schedule }, { status: 201 })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return NextResponse.json({ ok: false, error: 'Sudah ada jadwal aktif pada waktu tersebut' }, { status: 409 })
    return internalError('schedules.create', error)
  }
}
