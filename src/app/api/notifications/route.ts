import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getAccessibleElderlyIds } from '@/lib/authorization'
import { internalError, validationError } from '@/lib/apiErrors'

type NotificationRow = {
  id: string
  type: string
  title: string
  message: string
  scheduledAt: Date
  createdAt: Date
  isRead: boolean
  elderlyName: string | null
  medicationName: string | null
  scheduleTime: Date | null
}

const querySchema = z.object({
  unread: z.enum(['true', 'false']).optional(),
  is_read: z.enum(['true', 'false']).optional(),
}).strict().superRefine((value, context) => {
  if (value.unread !== undefined && value.is_read !== undefined && (value.unread === 'false') !== (value.is_read === 'true')) {
    context.addIssue({ code: 'custom', path: ['is_read'], message: 'Filter unread dan is_read saling bertentangan' })
  }
})

export async function GET(request: Request) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })

    const params = new URL(request.url).searchParams
    const query = querySchema.safeParse(Object.fromEntries(params))
    if (!query.success) return validationError(query.error.issues)
    const { unread: unreadParam, is_read: readParam } = query.data
    const isReadFilter = unreadParam === 'true' ? false : unreadParam === 'false' ? true : readParam === undefined ? undefined : readParam === 'true'

    const elderlyIds = await getAccessibleElderlyIds(session.userId, session.role)
    if (elderlyIds.length === 0) return NextResponse.json({ ok: true, data: [], unreadCount: 0 })
    const idList = Prisma.join(elderlyIds.map((id) => Prisma.sql`${id}::uuid`))
    const readCondition = isReadFilter === undefined ? Prisma.empty : Prisma.sql`AND n."read" = ${isReadFilter}`
    const rows = await prisma.$queryRaw<NotificationRow[]>(Prisma.sql`
      SELECT n.id, n.type, n.title, n.message,
        n.scheduled_at AS "scheduledAt", n.created_at AS "createdAt", n."read" AS "isRead",
        ep.name AS "elderlyName",
        m.name AS "medicationName",
        COALESCE(l.scheduled_at, n.scheduled_at) AS "scheduleTime"
      FROM notifications n
      JOIN elderly_profiles ep ON ep.id = n.recipient_id
      LEFT JOIN medications m ON m.id = n.related_medication_id
      LEFT JOIN medication_logs l ON l.id = n.related_log_id
      WHERE n.recipient_id IN (${idList})
      ${readCondition}
      ORDER BY n.created_at DESC, n.id DESC
    `)
    const unreadCount = await prisma.notification.count({
      where: { read: false, recipientId: { in: elderlyIds } },
    })
    return NextResponse.json({
      ok: true,
      data: rows.map((row) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        message: row.message,
        elderlyName: row.elderlyName,
        medicationName: row.medicationName,
        scheduleTime: row.scheduleTime,
        scheduledAt: row.scheduledAt,
        createdAt: row.createdAt,
        is_read: row.isRead,
      })),
      unreadCount,
    })
  } catch (error) {
    return internalError('notifications.list', error)
  }
}
