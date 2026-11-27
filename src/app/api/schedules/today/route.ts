import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getAccessibleElderlyIds } from '@/lib/authorization'
import { internalError, validationError } from '@/lib/apiErrors'

const TZ = 'Asia/Jakarta'
const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const querySchema = z.object({ elderlyId: z.string().uuid('elderlyId harus UUID').optional() }).strict()

export async function GET(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return validationError(query.error.issues)
    const accessibleIds = await getAccessibleElderlyIds(session.userId, session.role as 'family' | 'elderly' | 'caregiver')
    const requestedId = query.data.elderlyId
    const elderlyIds = requestedId ? accessibleIds.filter((id) => id === requestedId) : accessibleIds
    if (requestedId && elderlyIds.length === 0) return NextResponse.json({ ok: false, error: 'Lansia tidak ditemukan atau tidak dapat diakses' }, { status: 403 })

    const now = new Date()
    const localParts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
    const part = (type: string) => localParts.find((item) => item.type === type)!.value
    const dateKey = `${part('year')}-${part('month')}-${part('day')}`
    const weekday = dayNames[new Date(`${dateKey}T12:00:00Z`).getUTCDay()]
    const start = new Date(`${dateKey}T00:00:00+07:00`)
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)

    const schedules = await prisma.medicationSchedule.findMany({
      where: {
        active: true,
        daysOfWeek: { has: weekday },
        OR: [{ startDate: null }, { startDate: { lte: end } }],
        AND: [{ OR: [{ endDate: null }, { endDate: { gte: start } }] }],
        medication: { elderlyId: { in: elderlyIds } },
      },
      include: { medication: { include: { elderly: { select: { name: true } } } } },
      orderBy: { timeOfDay: 'asc' },
    })
    const logs = await prisma.medicationLog.findMany({ where: { medicationId: { in: schedules.map((s) => s.medicationId) }, scheduledAt: { gte: start, lt: end } } })
    const logByKey = new Map(logs.map((log) => [`${log.medicationId}|${log.scheduledAt.toISOString()}`, log]))
    const today = schedules.map((schedule) => {
      const [hour, minute] = schedule.timeOfDay.split(':').map(Number)
      const scheduledAt = new Date(start.getTime() + (hour * 60 + minute) * 60_000)
      const log = logByKey.get(`${schedule.medicationId}|${scheduledAt.toISOString()}`)
      const status = log?.status ?? (scheduledAt.getTime() + 30 * 60 * 1000 <= now.getTime() ? 'missed' : 'pending')
      return { scheduleId: schedule.id, medicationId: schedule.medicationId, elderlyId: schedule.medication.elderlyId, elderlyName: schedule.medication.elderly.name, medicationName: schedule.medication.name, dosage: schedule.medication.dosage, photoUrl: schedule.medication.photoUrl, timeOfDay: schedule.timeOfDay, instruction: schedule.instruction, scheduledAt: scheduledAt.toISOString(), status, logId: log?.id ?? null }
    })
    // Keep the API envelope consistent with the dashboard, schedule list, and
    // reminder screen, which read the date and schedule rows from body.data.
    return NextResponse.json({ ok: true, data: { date: dateKey, data: today } })
  } catch (error) {
    return internalError('schedules.today', error)
  }
}
