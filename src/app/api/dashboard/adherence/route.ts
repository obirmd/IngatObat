import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { hasRole } from '@/lib/authorization'
import { apiError, internalError, validationError } from '@/lib/apiErrors'

type SummaryRow = {
  total7: bigint
  taken7: bigint
  missed7: bigint
  skipped7: bigint
  onTime7: bigint
  total30: bigint
  taken30: bigint
  missed30: bigint
  skipped30: bigint
  onTime30: bigint
}

type MissedRow = { period: number; medicationId: string; name: string; elderlyName: string; missedCount: bigint }

export async function GET(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    if (!hasRole(session.role, ['family', 'caregiver'])) return NextResponse.json({ ok: false, error: 'Hanya keluarga atau caregiver yang dapat mengakses dashboard ini' }, { status: 403 })

    const query = z.object({ elderlyId: z.string().uuid('elderlyId harus UUID').optional() }).strict().safeParse(Object.fromEntries(new URL(request.url).searchParams))
    if (!query.success) return validationError(query.error.issues)
    const requestedId = query.data.elderlyId
    const links = await prisma.familyLink.findMany({
      where: { userId: session.userId, status: 'active', ...(requestedId ? { elderlyId: requestedId } : {}) },
      select: { elderlyId: true },
    })
    const elderlyIds = Array.from(new Set(links.map((link) => link.elderlyId)))
    if (requestedId && elderlyIds.length === 0) return apiError('Lansia tidak ditemukan atau belum terhubung', 403, 'FORBIDDEN')
    if (elderlyIds.length === 0) return NextResponse.json({ ok: true, data: { last7Days: emptySummary(), last30Days: emptySummary() } })

    const now = new Date()
    const since7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const idList = Prisma.join(elderlyIds.map((id) => Prisma.sql`${id}::uuid`))
    const filter = Prisma.sql`elderly_id IN (${idList}) AND scheduled_at >= ${since30}`
    const [summaryRows, missedRows] = await Promise.all([
      prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
        SELECT
          COUNT(*) FILTER (WHERE scheduled_at >= ${since7} AND status <> 'pending') AS "total7",
          COUNT(*) FILTER (WHERE scheduled_at >= ${since7} AND status = 'taken') AS "taken7",
          COUNT(*) FILTER (WHERE scheduled_at >= ${since7} AND status = 'missed') AS "missed7",
          COUNT(*) FILTER (WHERE scheduled_at >= ${since7} AND status = 'skipped') AS "skipped7",
          COUNT(*) FILTER (WHERE scheduled_at >= ${since7} AND status = 'taken' AND taken_at <= scheduled_at) AS "onTime7",
          COUNT(*) FILTER (WHERE status <> 'pending') AS "total30",
          COUNT(*) FILTER (WHERE status = 'taken') AS "taken30",
          COUNT(*) FILTER (WHERE status = 'missed') AS "missed30",
          COUNT(*) FILTER (WHERE status = 'skipped') AS "skipped30",
          COUNT(*) FILTER (WHERE status = 'taken' AND taken_at <= scheduled_at) AS "onTime30"
        FROM medication_logs WHERE ${filter}
      `),
      prisma.$queryRaw<MissedRow[]>(Prisma.sql`
        SELECT CASE WHEN l.scheduled_at >= ${since7} THEN 7 ELSE 30 END AS period,
          l.medication_id AS "medicationId", m.name, e.name AS "elderlyName",
          COUNT(*) AS "missedCount"
        FROM medication_logs l
        JOIN medications m ON m.id = l.medication_id
        JOIN elderly_profiles e ON e.id = l.elderly_id
        WHERE l.elderly_id IN (${idList}) AND l.scheduled_at >= ${since30} AND l.status = 'missed'
        GROUP BY period, l.medication_id, m.name, e.name
        ORDER BY period, COUNT(*) DESC, m.name ASC
      `),
    ])
    const row = summaryRows[0]
    const missedFor = (period: number) => {
      const item = missedRows.find((candidate) => candidate.period === period)
      return item ? { medicationId: item.medicationId, name: item.name, elderlyName: item.elderlyName, missed: Number(item.missedCount) } : null
    }
    return NextResponse.json({ ok: true, data: {
      last7Days: makeSummary(row, '7', missedFor(7)),
      last30Days: makeSummary(row, '30', missedFor(30)),
    } })
  } catch (error) {
    return internalError('dashboard.adherence', error)
  }
}

function makeSummary(row: SummaryRow | undefined, period: '7' | '30', mostMissed: { medicationId: string; name: string; elderlyName: string; missed: number } | null) {
  const total = Number(row?.[`total${period}` as 'total7' | 'total30'] ?? 0)
  const taken = Number(row?.[`taken${period}` as 'taken7' | 'taken30'] ?? 0)
  const missed = Number(row?.[`missed${period}` as 'missed7' | 'missed30'] ?? 0)
  const skipped = Number(row?.[`skipped${period}` as 'skipped7' | 'skipped30'] ?? 0)
  const onTime = Number(row?.[`onTime${period}` as 'onTime7' | 'onTime30'] ?? 0)
  return {
    adherencePercentage: total === 0 ? 0 : Math.round((onTime / total) * 10000) / 100,
    total,
    taken,
    missed,
    skipped,
    mostMissedMedication: mostMissed,
  }
}

function emptySummary() {
  return { adherencePercentage: 0, total: 0, taken: 0, missed: 0, skipped: 0, mostMissedMedication: null }
}
