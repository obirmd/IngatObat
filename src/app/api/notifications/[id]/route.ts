import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { getAccessibleElderlyIds } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const idSchema = z.string().uuid('ID notifikasi tidak valid')
const patchSchema = z.object({ is_read: z.literal(true) }).strict()

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const id = idSchema.safeParse(params.id)
    if (!id.success) return validationError(id.error.issues)
    const body = patchSchema.safeParse(await request.json())
    if (!body.success) return validationError(body.error.issues)
    const elderlyIds = await getAccessibleElderlyIds(session.userId, session.role)
    const notification = await prisma.notification.findFirst({
      where: { id: params.id, recipientId: { in: elderlyIds } },
      select: { id: true },
    })
    if (!notification) return NextResponse.json({ ok: false, error: 'Notifikasi tidak ditemukan atau tidak dapat diakses' }, { status: 404 })
    await prisma.notification.update({ where: { id: notification.id }, data: { read: true } })
    return NextResponse.json({ ok: true, data: { id: notification.id, is_read: true } })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('notifications.mark-read', error)
  }
}
