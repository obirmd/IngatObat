import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

export type ExternalChannelType = 'whatsapp' | 'sms'

export type ExternalMessagingConfig = {
  enabled: boolean
  provider: 'twilio'
  accountSid: string
  authToken: string
  smsFrom: string | null
  whatsappFrom: string | null
  channels: ExternalChannelType[]
  defaultCountryCode: string
  reminderFallbackMinutes: number
  escalationFallbackMinutes: number
}

export type TwilioSendInput = {
  channel: ExternalChannelType
  to: string
  body: string
  config: ExternalMessagingConfig
  fetchImpl?: typeof fetch
}

export type TwilioSendResult = {
  ok: boolean
  sid?: string
  error?: string
}

const TIME_ZONE = 'Asia/Jakarta'
const LOOKBACK_HOURS = 3
let disabledWarned = false

function cleanEnv(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (/^(replace-with-|your-|generate-|example)/i.test(trimmed)) return null
  return trimmed
}

function parseNonNegativeMinutes(value: string | undefined, fallback: number): number {
  if (!value?.trim()) return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

function formatWhatsAppEndpoint(phone: string): string {
  return phone.startsWith('whatsapp:') ? phone : `whatsapp:${phone}`
}

/** Reads optional Twilio WhatsApp/SMS settings from `.env` without throwing when unconfigured. */
export function getExternalMessagingConfig(): ExternalMessagingConfig {
  const flag = process.env.EXTERNAL_MESSAGING_ENABLED?.trim().toLowerCase()
  const provider = (process.env.EXTERNAL_MESSAGING_PROVIDER?.trim().toLowerCase() || 'twilio') as 'twilio'
  const accountSid = cleanEnv(process.env.TWILIO_ACCOUNT_SID) ?? ''
  const authToken = cleanEnv(process.env.TWILIO_AUTH_TOKEN) ?? ''
  const smsFromRaw = cleanEnv(process.env.TWILIO_SMS_FROM)
  const whatsappFromRaw = cleanEnv(process.env.TWILIO_WHATSAPP_FROM)
  const defaultCountryCode = cleanEnv(process.env.EXTERNAL_MESSAGING_DEFAULT_COUNTRY_CODE) ?? '+62'

  const smsFrom = smsFromRaw ? normalizePhoneNumber(smsFromRaw, defaultCountryCode) : null
  const whatsappPhone = whatsappFromRaw
    ? normalizePhoneNumber(whatsappFromRaw.replace(/^whatsapp:/i, ''), defaultCountryCode)
    : null
  const whatsappFrom = whatsappPhone ? formatWhatsAppEndpoint(whatsappPhone) : null

  const channels: ExternalChannelType[] = []
  if (whatsappFrom) channels.push('whatsapp')
  if (smsFrom) channels.push('sms')

  const explicitlyDisabled = flag === 'false' || flag === '0' || process.env.EXTERNAL_MESSAGING_PROVIDER?.trim().toLowerCase() === 'disabled'
  const hasCredentials = provider === 'twilio' && Boolean(accountSid && authToken && channels.length > 0)
  const enabled = !explicitlyDisabled && hasCredentials

  return {
    enabled,
    provider: 'twilio',
    accountSid,
    authToken,
    smsFrom,
    whatsappFrom,
    channels,
    defaultCountryCode,
    reminderFallbackMinutes: parseNonNegativeMinutes(process.env.EXTERNAL_REMINDER_FALLBACK_MINUTES, 10),
    escalationFallbackMinutes: parseNonNegativeMinutes(process.env.EXTERNAL_ESCALATION_FALLBACK_MINUTES, 5),
  }
}

export function isExternalMessagingConfigured(): boolean {
  return getExternalMessagingConfig().enabled
}

/** Normalizes local Indonesian or international phone numbers into E.164 format. */
export function normalizePhoneNumber(rawPhone: string | null | undefined, defaultCountryCode = '+62'): string | null {
  if (!rawPhone) return null
  const compact = rawPhone.replace(/[\s()-]/g, '').trim()
  if (!compact) return null

  const prefix = defaultCountryCode.startsWith('+') ? defaultCountryCode : `+${defaultCountryCode}`
  let normalized = compact
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`
  } else if (normalized.startsWith('0')) {
    normalized = `${prefix}${normalized.slice(1)}`
  } else if (!normalized.startsWith('+')) {
    const digitsOnly = normalized.replace(/[^\d]/g, '')
    const countryDigits = prefix.slice(1)
    normalized = digitsOnly.startsWith(countryDigits) ? `+${digitsOnly}` : `${prefix}${digitsOnly}`
  }

  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null
}

/** Formats a Date into `HH:mm` in Asia/Jakarta for reminder and escalation templates. */
export function formatScheduleTimeJakarta(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

export function formatReminderMessage(params: {
  elderlyName: string
  medicationName: string
  dosage: string
  scheduleTime: string
}): string {
  return `[IngatObat] Pengingat minum obat untuk ${params.elderlyName}: ${params.medicationName} (${params.dosage}), jadwal pukul ${params.scheduleTime} WIB. Mohon segera konfirmasi di aplikasi setelah diminum.`
}

export function formatEscalationMessage(params: {
  elderlyName: string
  medicationName: string
  dosage: string
  scheduleTime: string
}): string {
  return `[IngatObat] Peringatan: ${params.elderlyName} belum mengonfirmasi minum obat ${params.medicationName} (${params.dosage}) jadwal pukul ${params.scheduleTime} WIB selama lebih dari 30 menit. Mohon segera hubungi atau bantu konfirmasi.`
}

/** Sends a single WhatsApp or SMS message through Twilio's REST Messages API. */
export async function sendTwilioMessage({
  channel,
  to,
  body,
  config,
  fetchImpl = fetch,
}: TwilioSendInput): Promise<TwilioSendResult> {
  const from = channel === 'whatsapp' ? config.whatsappFrom : config.smsFrom
  if (!config.accountSid || !config.authToken || !from) {
    return { ok: false, error: `Twilio credentials or sender for ${channel} not configured` }
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`
  const destination = channel === 'whatsapp' ? formatWhatsAppEndpoint(to) : to
  const credentials = Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64')
  const payload = new URLSearchParams({ To: destination, From: from, Body: body })

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: payload.toString(),
    })

    const rawText = await response.text()
    let parsed: { sid?: string; message?: string; code?: number } | null = null
    try {
      parsed = JSON.parse(rawText) as { sid?: string; message?: string; code?: number }
    } catch {
      parsed = null
    }

    if (!response.ok) {
      return {
        ok: false,
        error: parsed?.message ?? `Twilio HTTP ${response.status}`,
      }
    }
    return parsed?.sid ? { ok: true, sid: parsed.sid } : { ok: true }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Network error sending Twilio message',
    }
  }
}

/**
 * Dispatches optional WhatsApp/SMS fallback notifications for unread reminders (to elderly)
 * and 30-minute missed escalations (to family/caregiver) when push notifications are not opened
 * or when no push subscription exists.
 */
export async function processExternalNotifications(
  now = new Date(),
  options: { fetchImpl?: typeof fetch; config?: ExternalMessagingConfig } = {}
): Promise<{ attempted: number; sent: number; failed: number }> {
  const config = options.config ?? getExternalMessagingConfig()
  if (!config.enabled) {
    if (!disabledWarned) {
      console.info('[external-messaging] disabled: configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM or TWILIO_SMS_FROM to enable WhatsApp/SMS fallback')
      disabledWarned = true
    }
    return { attempted: 0, sent: 0, failed: 0 }
  }

  const lookbackStart = new Date(now.getTime() - LOOKBACK_HOURS * 60 * 60 * 1000)
  const notifications = await prisma.notification.findMany({
    where: {
      read: false,
      type: { in: ['reminder', 'missed_escalation'] },
      createdAt: { gte: lookbackStart, lte: now },
      relatedMedicationId: { not: null },
    },
    orderBy: { createdAt: 'asc' },
  })
  if (notifications.length === 0) return { attempted: 0, sent: 0, failed: 0 }

  const elderlyIds = Array.from(new Set(notifications.map((n) => n.recipientId)))
  const medicationIds = Array.from(
    new Set(notifications.map((n) => n.relatedMedicationId).filter((id): id is string => Boolean(id)))
  )
  const logIds = Array.from(
    new Set(notifications.map((n) => n.relatedLogId).filter((id): id is string => Boolean(id)))
  )

  const [elderlyProfiles, medications, logs] = await Promise.all([
    prisma.elderlyProfile.findMany({
      where: { id: { in: elderlyIds } },
      select: {
        id: true,
        name: true,
        emergencyPhone: true,
        user: { select: { id: true, name: true, phone: true } },
        familyLinks: {
          where: { status: 'active', userId: { not: null } },
          select: { user: { select: { id: true, name: true, phone: true } } },
        },
      },
    }),
    prisma.medication.findMany({
      where: { id: { in: medicationIds } },
      select: { id: true, name: true, dosage: true },
    }),
    logIds.length
      ? prisma.medicationLog.findMany({
          where: { id: { in: logIds } },
          select: {
            id: true,
            status: true,
            scheduledAt: true,
            schedule: { select: { timeOfDay: true } },
          },
        })
      : Promise.resolve([]),
  ])

  const elderlyMap = new Map(elderlyProfiles.map((e) => [e.id, e]))
  const medicationMap = new Map(medications.map((m) => [m.id, m]))
  const logMap = new Map(logs.map((l) => [l.id, l]))

  const candidateUserIds = Array.from(
    new Set(
      elderlyProfiles.flatMap((e) => [
        ...(e.user ? [e.user.id] : []),
        ...e.familyLinks.map((link) => link.user?.id).filter((id): id is string => Boolean(id)),
      ])
    )
  )
  const pushCounts = candidateUserIds.length
    ? await prisma.pushSubscription.groupBy({
        by: ['userId'],
        where: { userId: { in: candidateUserIds } },
        _count: { _all: true },
      })
    : []
  const pushCountMap = new Map(pushCounts.map((row) => [row.userId, row._count._all]))

  type PendingSend = {
    notificationId: string
    recipientUserId: string
    channel: ExternalChannelType
    destination: string
    messageBody: string
    dedupeKey: string
  }
  const planned: PendingSend[] = []

  for (const notification of notifications) {
    const elderly = elderlyMap.get(notification.recipientId)
    const medication = notification.relatedMedicationId
      ? medicationMap.get(notification.relatedMedicationId)
      : undefined
    if (!elderly || !medication) continue

    const relatedLog = notification.relatedLogId ? logMap.get(notification.relatedLogId) : undefined
    if (notification.type === 'reminder' && relatedLog && relatedLog.status !== 'pending') {
      continue
    }

    const scheduleTime =
      relatedLog?.schedule?.timeOfDay ??
      formatScheduleTimeJakarta(relatedLog?.scheduledAt ?? notification.scheduledAt)
    const elapsedMs = now.getTime() - notification.createdAt.getTime()

    if (notification.type === 'reminder') {
      const user = elderly.user
      const hasPush = user ? (pushCountMap.get(user.id) ?? 0) > 0 : false
      const requiredDelayMs = hasPush ? config.reminderFallbackMinutes * 60 * 1000 : 0
      if (elapsedMs < requiredDelayMs) continue

      const phone = normalizePhoneNumber(user?.phone || elderly.emergencyPhone, config.defaultCountryCode)
      if (!phone) continue

      const recipientUserId = user?.id ?? elderly.id
      const messageBody = formatReminderMessage({
        elderlyName: elderly.name,
        medicationName: medication.name,
        dosage: medication.dosage,
        scheduleTime,
      })
      const baseScope = notification.relatedLogId ? `reminder:${notification.relatedLogId}` : notification.id
      for (const channel of config.channels) {
        planned.push({
          notificationId: notification.id,
          recipientUserId,
          channel,
          destination: channel === 'whatsapp' ? formatWhatsAppEndpoint(phone) : phone,
          messageBody,
          dedupeKey: `${baseScope}:${recipientUserId}:${channel}`,
        })
      }
    } else if (notification.type === 'missed_escalation') {
      const messageBody = formatEscalationMessage({
        elderlyName: elderly.name,
        medicationName: medication.name,
        dosage: medication.dosage,
        scheduleTime,
      })
      const baseScope = notification.relatedLogId ? `missed:${notification.relatedLogId}` : notification.id

      for (const link of elderly.familyLinks) {
        const familyUser = link.user
        if (!familyUser) continue
        const hasPush = (pushCountMap.get(familyUser.id) ?? 0) > 0
        const requiredDelayMs = hasPush ? config.escalationFallbackMinutes * 60 * 1000 : 0
        if (elapsedMs < requiredDelayMs) continue

        const phone = normalizePhoneNumber(familyUser.phone, config.defaultCountryCode)
        if (!phone) continue

        for (const channel of config.channels) {
          planned.push({
            notificationId: notification.id,
            recipientUserId: familyUser.id,
            channel,
            destination: channel === 'whatsapp' ? formatWhatsAppEndpoint(phone) : phone,
            messageBody,
            dedupeKey: `${baseScope}:${familyUser.id}:${channel}`,
          })
        }
      }
    }
  }

  if (planned.length === 0) return { attempted: 0, sent: 0, failed: 0 }

  // Deduplicate within the same batch first
  const uniquePlanned = Array.from(new Map(planned.map((item) => [item.dedupeKey, item])).values())
  const existingLogs = await prisma.externalNotificationLog.findMany({
    where: { dedupeKey: { in: uniquePlanned.map((item) => item.dedupeKey) } },
    select: { dedupeKey: true },
  })
  const existingKeySet = new Set(existingLogs.map((row) => row.dedupeKey))
  const toDispatch = uniquePlanned.filter((item) => !existingKeySet.has(item.dedupeKey))
  if (toDispatch.length === 0) return { attempted: 0, sent: 0, failed: 0 }

  let sent = 0
  let failed = 0

  for (const item of toDispatch) {
    const result = await sendTwilioMessage({
      channel: item.channel,
      to: item.destination.replace(/^whatsapp:/, ''),
      body: item.messageBody,
      config,
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    })

    if (result.ok) sent++
    else failed++

    try {
      await prisma.externalNotificationLog.create({
        data: {
          notificationId: item.notificationId,
          recipientUserId: item.recipientUserId,
          channel: item.channel,
          destination: item.destination,
          messageBody: item.messageBody,
          provider: config.provider,
          providerSid: result.sid ?? null,
          status: result.ok ? 'sent' : 'failed',
          errorMessage: result.error ?? null,
          dedupeKey: item.dedupeKey,
        },
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        continue
      }
      throw error
    }
  }

  console.info(`[external-messaging] dispatched attempted=${toDispatch.length} sent=${sent} failed=${failed}`)
  return { attempted: toDispatch.length, sent, failed }
}
