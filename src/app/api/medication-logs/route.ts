import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { canAccessElderly } from '@/lib/authorization'
import { apiError, internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const logSchema = z.object({
  scheduleId: z.string().uuid(),
  scheduledAt: z.coerce.date(),
  status: z.enum(['taken', 'skipped']),
  takenAt: z.coerce.date().optional(),
  skipReason: z.enum(['lupa', 'mual', 'obat habis']).optional(),
}).strict().superRefine((data, ctx) => {
  if (data.status === 'skipped' && !data.skipReason) ctx.addIssue({ code: 'custom', path: ['skipReason'], message: 'Alasan wajib diisi untuk status skipped' })
  if (data.status === 'taken' && data.skipReason) ctx.addIssue({ code: 'custom', path: ['skipReason'], message: 'Alasan hanya berlaku untuk status skipped' })
})

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const parsed = logSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const data = parsed.data
    const schedule = await prisma.medicationSchedule.findFirst({
      where: { id: data.scheduleId },
      select: { id: true, medicationId: true, medication: { select: { id: true, elderlyId: true } } },
    })
    if (!schedule || !(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', schedule.medication.elderlyId))) return NextResponse.json({ ok: false, error: 'Jadwal tidak ditemukan atau tidak dapat diakses' }, { status: 404 })

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.medicationLog.findUnique({
        where: { scheduleId_scheduledAt: { scheduleId: schedule.id, scheduledAt: data.scheduledAt } },
      })
      if (existing && existing.status !== 'pending') throw new Error('MEDICATION_LOG_ALREADY_CONFIRMED')
      if (data.status === 'taken') {
        const current = await tx.medication.findUniqueOrThrow({ where: { id: schedule.medicationId }, select: { stockTablets: true } })
        if (current.stockTablets !== null) {
          const changed = await tx.medication.updateMany({ where: { id: schedule.medicationId, stockTablets: { gt: 0 } }, data: { stockTablets: { decrement: 1 } } })
          if (changed.count === 0) throw new Error('MEDICATION_OUT_OF_STOCK')
        }
      }
      const logData = {
        medicationId: schedule.medicationId,
        elderlyId: schedule.medication.elderlyId,
        scheduleId: schedule.id,
        scheduledAt: data.scheduledAt,
        status: data.status,
        takenAt: data.status === 'taken' ? (data.takenAt ?? new Date()) : null,
        reasonSkipped: data.status === 'skipped' ? data.skipReason! : null,
        markedBy: session.userId,
      }
      let log
      if (existing) {
        const updated = await tx.medicationLog.updateMany({ where: { id: existing.id, status: 'pending' }, data: logData })
        if (!updated.count) throw new Error('MEDICATION_LOG_ALREADY_CONFIRMED')
        log = await tx.medicationLog.findUniqueOrThrow({ where: { id: existing.id } })
      } else {
        log = await tx.medicationLog.create({ data: logData })
      }
      const medication = await tx.medication.findUniqueOrThrow({ where: { id: schedule.medicationId }, select: { stockTablets: true } })
      return { log, remainingStock: medication.stockTablets }
    })
    return NextResponse.json({ ok: true, data: { ...result.log, remainingStock: result.remainingStock } }, { status: 201 })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    if (error instanceof Error && error.message === 'MEDICATION_OUT_OF_STOCK') return apiError('Stok obat habis', 409, 'OUT_OF_STOCK')
    if (error instanceof Error && error.message === 'MEDICATION_LOG_ALREADY_CONFIRMED') return apiError('Log untuk jadwal dan waktu ini sudah dikonfirmasi', 409, 'LOG_ALREADY_CONFIRMED')
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return apiError('Log untuk jadwal dan waktu ini sudah tercatat', 409, 'DUPLICATE_LOG')
    return internalError('medication-logs.create', error)
  }
}
