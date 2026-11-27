import cron from 'node-cron'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { sendPushToUsers } from '@/lib/webPush'
import { processExternalNotifications } from '@/lib/externalMessaging'

const TIME_ZONE = 'Asia/Jakarta'
const TEN_MINUTES = 10 * 60 * 1000
const THIRTY_MINUTES = 30 * 60 * 1000
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

type WorkerGlobal = typeof globalThis & { __ingatObatReminderWorkerStarted?: boolean }

export function startReminderWorker() {
  const state = globalThis as WorkerGlobal
  if (state.__ingatObatReminderWorkerStarted) return
  state.__ingatObatReminderWorkerStarted = true
  console.info('[reminder-worker] started; schedule=* * * * * timezone=Asia/Jakarta')
  cron.schedule('* * * * *', () => {
    void runReminderCycle().catch((error) => console.error('[reminder-worker] cycle failed:', error))
  }, { timezone: TIME_ZONE, noOverlap: true })
}

export async function runReminderCycle(now = new Date()) {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => local.find((part) => part.type === type)!.value
  const date = `${get('year')}-${get('month')}-${get('day')}`
  const weekday = get('weekday').toLowerCase()
  const hhmm = `${get('hour')}:${get('minute')}`
  const scheduledAt = new Date(`${date}T${hhmm}:00+07:00`)
  const schedules = await prisma.medicationSchedule.findMany({
    where: {
      active: true,
      timeOfDay: hhmm,
      daysOfWeek: { has: weekday },
      OR: [{ startDate: null }, { startDate: { lte: scheduledAt } }],
      AND: [{ OR: [{ endDate: null }, { endDate: { gte: scheduledAt } }] }],
    },
    include: { medication: { include: { elderly: { select: { userId: true, familyLinks: { where: { status: 'active' }, select: { userId: true } } } } } } },
  })

  for (const schedule of schedules) {
    try {
      const log = await prisma.medicationLog.upsert({
        where: { scheduleId_scheduledAt: { scheduleId: schedule.id, scheduledAt } },
        update: {},
        create: {
          scheduleId: schedule.id,
          medicationId: schedule.medicationId,
          elderlyId: schedule.medication.elderlyId,
          scheduledAt,
          status: 'pending',
        },
      })
      if (log.status === 'pending' && now.getTime() - scheduledAt.getTime() < TEN_MINUTES) {
        await createNotification({
          recipientId: schedule.medication.elderlyId,
          type: 'reminder',
          title: 'Waktunya minum obat',
          message: `Saatnya minum ${schedule.medication.name} (${schedule.medication.dosage}).`,
          scheduledAt,
          relatedMedicationId: schedule.medicationId,
          relatedLogId: log.id,
          dedupeKey: `reminder:${log.id}:0`,
          pushRecipientIds: pushUsers(schedule.medication.elderly),
        })
      }
    } catch (error) {
      console.error(`[reminder-worker] failed to create scheduled log schedule=${schedule.id}:`, error)
    }
  }

  await processPendingLogs(now)
  await processLowStock()
  await processExternalNotifications(now).catch((error) => {
    console.error('[external-messaging] fallback dispatch failed:', error)
  })
  console.info(`[reminder-worker] cycle complete at ${now.toISOString()} dueSchedules=${schedules.length}`)
}

async function processPendingLogs(now: Date) {
  const pending = await prisma.medicationLog.findMany({
    where: { status: 'pending', scheduledAt: { lte: now } },
    include: { medication: { include: { elderly: { select: { userId: true, familyLinks: { where: { status: 'active' }, select: { userId: true } } } } } } },
  })
  for (const log of pending) {
    const elapsed = now.getTime() - log.scheduledAt.getTime()
    if (elapsed >= THIRTY_MINUTES) {
      const changed = await prisma.medicationLog.updateMany({ where: { id: log.id, status: 'pending' }, data: { status: 'missed' } })
      if (changed.count) {
        if (log.medication.elderly.familyLinks.length > 0) {
          await createNotification({
            recipientId: log.elderlyId,
            type: 'missed_escalation',
            title: 'Obat belum dikonfirmasi',
            message: `${log.medication.name} belum dikonfirmasi lebih dari 30 menit.`,
            scheduledAt: now,
            relatedMedicationId: log.medicationId,
            relatedLogId: log.id,
            dedupeKey: `missed:${log.id}`,
            pushRecipientIds: pushUsers(log.medication.elderly),
          })
        }
        console.info(`[reminder-worker] marked missed log=${log.id} familyRecipients=${log.medication.elderly.familyLinks.length}`)
      }
      continue
    }
    const reminderIndex = Math.floor(elapsed / TEN_MINUTES)
    if (reminderIndex > 0) {
      await createNotification({
        recipientId: log.elderlyId,
        type: 'reminder',
        title: 'Pengingat minum obat',
        message: `Konfirmasi minum ${log.medication.name} atau catat jika dilewati.`,
        scheduledAt: now,
        relatedMedicationId: log.medicationId,
        relatedLogId: log.id,
        dedupeKey: `reminder:${log.id}:${reminderIndex}`,
        pushRecipientIds: pushUsers(log.medication.elderly),
      })
    }
  }
}

async function processLowStock() {
  const medications = await prisma.medication.findMany({
    where: { stockTablets: { not: null } },
    include: { elderly: { select: { userId: true, familyLinks: { where: { status: 'active' }, select: { userId: true } } } } },
  })
  for (const medication of medications) {
    const threshold = 20
    const stock = medication.stockTablets!
    if (stock > threshold) {
      if (medication.lowStockNotified) await prisma.medication.updateMany({ where: { id: medication.id, lowStockNotified: true }, data: { lowStockNotified: false } })
      continue
    }
    if (medication.lowStockNotified) continue
    let claimed = false
    try {
      claimed = await prisma.$transaction(async (tx) => {
        const updated = await tx.medication.updateMany({ where: { id: medication.id, lowStockNotified: false, stockTablets: { lte: threshold } }, data: { lowStockNotified: true } })
        if (!updated.count) return false
        await tx.notification.create({ data: {
          recipientId: medication.elderlyId,
          type: 'low_stock',
          title: 'Stok obat menipis',
          message: `Stok ${medication.name} tersisa ${stock} tablet. Batas peringatan adalah ${threshold} tablet.`,
          scheduledAt: new Date(),
          relatedMedicationId: medication.id,
          relatedLogId: null,
          dedupeKey: `low_stock:${medication.id}:${Date.now()}`,
        } })
        return true
      })
      if (!claimed) continue
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') continue
      throw error
    }
    if (claimed) await sendPushToUsers(pushUsers(medication.elderly), {
      title: 'Stok obat menipis',
      body: `Stok ${medication.name} tersisa ${stock} tablet. Batas peringatan adalah ${threshold} tablet.`,
      url: '/notifikasi',
      tag: `low-stock-${medication.id}`,
    })
    console.info(`[reminder-worker] low stock notification medication=${medication.id} stock=${stock} threshold=${threshold}`)
  }
}

async function createNotification(data: {
  recipientId: string
  type: 'reminder' | 'missed_escalation' | 'low_stock'
  title: string
  message: string
  scheduledAt: Date
  relatedMedicationId: string
  relatedLogId: string | null
  dedupeKey: string
  pushRecipientIds?: string[]
}) {
  try {
    const { pushRecipientIds = [], ...notificationData } = data
    await prisma.notification.create({ data: notificationData })
    if (pushRecipientIds.length) await sendPushToUsers(pushRecipientIds, { title: data.title, body: data.message, url: data.type === 'reminder' ? '/pengingat' : '/notifikasi', tag: data.dedupeKey })
    console.info(`[reminder-worker] notification created type=${data.type} key=${data.dedupeKey}`)
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return
    throw error
  }
}

function pushUsers(elderly: { userId: string | null; familyLinks: { userId: string | null }[] }) {
  return Array.from(new Set([elderly.userId, ...elderly.familyLinks.map((link) => link.userId)].filter((id): id is string => Boolean(id))))
}
