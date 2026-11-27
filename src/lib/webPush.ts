import * as webpush from 'web-push'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

let configured = false
let warned = false

export function getVapidPublicKey() {
  const key = process.env.VAPID_PUBLIC_KEY?.trim()
  return key && !key.startsWith('generate-') ? key : null
}

export function isWebPushConfigured() {
  return Boolean(getVapidPublicKey() && process.env.VAPID_PRIVATE_KEY?.trim() && !process.env.VAPID_PRIVATE_KEY.trim().startsWith('generate-') && process.env.VAPID_SUBJECT?.trim())
}

function configureWebPush() {
  const publicKey = getVapidPublicKey()
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim()
  const subject = process.env.VAPID_SUBJECT?.trim()
  if (!isWebPushConfigured() || !publicKey || !privateKey || !subject) {
    if (!warned) {
      console.warn('[web-push] disabled: configure VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT')
      warned = true
    }
    return false
  }
  if (!configured) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey)
      configured = true
    } catch (error) {
      console.error('[web-push] invalid VAPID configuration:', error instanceof Error ? error.message : 'invalid configuration')
      return false
    }
  }
  return true
}

export async function sendPushToUsers(userIds: string[], payload: { title: string; body: string; url?: string; tag?: string }) {
  if (!userIds.length || !configureWebPush()) return
  let rows
  try {
    rows = await prisma.pushSubscription.findMany({
      where: { userId: { in: Array.from(new Set(userIds)) } },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    })
  } catch (error) {
    console.error('[web-push] failed to load subscriptions:', error instanceof Error ? error.message : 'database error')
    return
  }
  const subscriptions = Array.from(new Map(rows.map((subscription) => [subscription.endpoint, subscription])).values())
  const body = JSON.stringify({ title: payload.title, body: payload.body, url: payload.url ?? '/notifikasi', tag: payload.tag })
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, body)
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription.deleteMany({ where: { id: subscription.id } }).catch((cleanupError) => {
          console.error('[web-push] failed to remove expired subscription:', cleanupError)
        })
      } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
        console.error('[web-push] database error while sending:', error.code)
      } else {
        console.error(`[web-push] delivery failed status=${statusCode ?? 'unknown'}`)
      }
    }
  }))
}
