import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { ScheduleService } from '@/lib/scheduleService'
import { canAccessElderly } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const dayNames = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
const patchSchema = z.object({
  action: z.enum(['edit', 'pause', 'resume', 'stop']).optional(),
  timeOfDay: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  instruction: z.enum(['before_meal', 'after_meal', 'any']).optional(),
  daysOfWeek: z.array(z.enum(dayNames)).min(1).refine((v) => new Set(v).size === v.length).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, 'Perubahan jadwal wajib diisi')

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const id = z.string().uuid('ID jadwal harus UUID').safeParse(params.id)
    if (!id.success) return validationError(id.error.issues)
    const parsed = patchSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const { action = 'edit', ...updates } = parsed.data
    if (action === 'edit' && Object.keys(updates).length === 0) return NextResponse.json({ ok: false, error: 'Perubahan jadwal wajib diisi' }, { status: 400 })
    if (action !== 'edit' && Object.keys(updates).length > 0) return NextResponse.json({ ok: false, error: 'Aksi jeda, lanjutkan, atau hentikan tidak menerima field edit' }, { status: 400 })

    const existing = await prisma.medicationSchedule.findFirst({ where: { id: params.id }, include: { medication: { select: { elderlyId: true } } } })
    if (!existing || !(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', existing.medication.elderlyId))) return NextResponse.json({ ok: false, error: 'Jadwal tidak ditemukan atau tidak dapat diakses' }, { status: 404 })
    if (action === 'stop' && !existing.active) return NextResponse.json({ ok: false, error: 'Jadwal sudah dihentikan atau dijeda' }, { status: 409 })
    if (action === 'resume' && existing.active) return NextResponse.json({ ok: false, error: 'Jadwal sudah aktif' }, { status: 409 })

    const mergedTime = updates.timeOfDay ?? existing.timeOfDay
    const mergedDays = updates.daysOfWeek ?? existing.daysOfWeek
    const shouldBeActive = action === 'pause' ? false : action === 'resume' ? true : action === 'stop' ? false : existing.active
    if (shouldBeActive) {
      const conflict = await prisma.medicationSchedule.findFirst({ where: { id: { not: existing.id }, medicationId: existing.medicationId, timeOfDay: mergedTime, active: true }, select: { id: true } })
      if (conflict) return NextResponse.json({ ok: false, error: 'Sudah ada jadwal aktif pada waktu tersebut untuk obat ini' }, { status: 409 })
    }
    const finalUpdates = action === 'pause' ? { active: false } : action === 'resume' ? { active: true } : action === 'stop' ? { active: false, endDate: new Date() } : {
      ...(updates.timeOfDay !== undefined ? { timeOfDay: updates.timeOfDay } : {}),
      ...(updates.instruction !== undefined ? { instruction: updates.instruction } : {}),
      ...(updates.daysOfWeek !== undefined ? { daysOfWeek: updates.daysOfWeek } : {}),
      ...(updates.startDate !== undefined ? { startDate: updates.startDate } : {}),
      ...(updates.endDate !== undefined ? { endDate: updates.endDate } : {}),
    }
    await new ScheduleService(prisma).updateSchedule({ scheduleId: existing.id, changedBy: session.userId, updates: finalUpdates })
    const schedule = await prisma.medicationSchedule.findUnique({ where: { id: existing.id } })
    return NextResponse.json({ ok: true, data: schedule })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('schedules.update', error)
  }
}
