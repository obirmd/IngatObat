import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { getVapidPublicKey, isWebPushConfigured } from '@/lib/webPush'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'

const subscriptionSchema = z.object({
  endpoint: z.string().url('Endpoint push tidak valid').max(2048).refine((value) => {
    try { return new URL(value).protocol === 'https:' } catch { return false }
  }, 'Endpoint push harus menggunakan HTTPS'),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{40,160}$/, 'Kunci p256dh tidak valid'),
    auth: z.string().regex(/^[A-Za-z0-9_-]{16,100}$/, 'Kunci auth tidak valid'),
  }).strict(),
}).strict()
const endpointSchema = z.object({ endpoint: subscriptionSchema.shape.endpoint }).strict()

export async function GET() {
  try {
    const session = getSession()
    if (!session.userId) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const count = await prisma.pushSubscription.count({ where: { userId: session.userId } })
    return NextResponse.json({ ok: true, data: { publicKey: isWebPushConfigured() ? getVapidPublicKey() : null, subscribed: count > 0, subscriptionCount: count } })
  } catch (error) { return internalError('push-subscriptions.status', error) }
}

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    if (!isWebPushConfigured()) {
      return NextResponse.json({ ok: false, error: 'Notifikasi push belum dikonfigurasi di server' }, { status: 503 })
    }
    const parsed = subscriptionSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    const subscription = await prisma.$transaction(async (tx) => {
      await tx.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, userId: { not: session.userId! } } })
      return tx.pushSubscription.upsert({
        where: { userId_endpoint: { userId: session.userId!, endpoint: parsed.data.endpoint } },
        create: { userId: session.userId!, endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth },
        update: { p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth },
      })
    })
    return NextResponse.json({ ok: true, data: { id: subscription.id } }, { status: 201 })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('push-subscriptions.create', error)
  }
}

export async function DELETE(request: Request) {
  try {
    const session = getSession()
    if (!session.userId) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const parsed = endpointSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)
    await prisma.pushSubscription.deleteMany({ where: { userId: session.userId, endpoint: parsed.data.endpoint } })
    return NextResponse.json({ ok: true, data: { removed: true } })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('push-subscriptions.delete', error)
  }
}
