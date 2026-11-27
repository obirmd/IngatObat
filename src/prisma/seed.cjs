'use strict'

/**
 * Plain-node demo seed (no tsx/ts-node).
 * Run: node src/prisma/seed.cjs   (or `npx prisma db seed`)
 *
 * Inserts exactly one consistent demo family:
 *   - 1 family member User + 1 elderly User
 *   - 1 ElderlyProfile
 *   - 1 FamilyLink
 *   - 2 Medication
 *   - 1 MedicationSchedule (daily)
 *   - 1 MedicationLog
 *
 * ScheduleChangeHistory is intentionally NOT seeded (written by the service).
 * id fields use DB `gen_random_uuid()` defaults in the schema, so we INSERT
 * explicit UUIDs here to keep the seed deterministic and idempotent.
 *
 * Note: the generated Prisma client is a build artifact. In a Docker image
 * built without `prisma generate` it can be missing, so we generate it
 * before requiring @prisma/client. This keeps `npx prisma db seed` working
 * inside the container as-is.
 */

const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const ROOT_DIR = path.resolve(__dirname, '..', '..')

// Ensure the generated Prisma client exists before requiring it.
// ponytail: the Dockerfile runner stage copies a node_modules without build
// artifacts, so we regenerate the client here; drop this once the image ships
// it (e.g. `COPY --from=builder /app/node_modules/.prisma ...`).
function ensurePrismaClient() {
  const clientDir = path.join(ROOT_DIR, 'node_modules', '.prisma', 'client')
  if (fs.existsSync(clientDir)) return
  console.log('Generating Prisma client (not found in image)...')
  execFileSync('npx', ['prisma', 'generate', '--schema', 'src/prisma/schema.prisma'], {
    stdio: 'inherit',
    cwd: ROOT_DIR,
  })
}

ensurePrismaClient()

const { PrismaClient } = require('@prisma/client')
const { PrismaPg } = require('@prisma/adapter-pg')
const bcrypt = require('bcryptjs')

const DATABASE_URL = process.env.DATABASE_URL
if (!DATABASE_URL) {
  console.error('DATABASE_URL is required')
  process.exit(1)
}

const adapter = new PrismaPg({ connectionString: DATABASE_URL })
const prisma = new PrismaClient({ adapter })

// Fixed UUIDs (valid v4-shaped) for deterministic, re-runnable seed data.
const ID = {
  familyUser: '11111111-1111-4111-8111-111111111111',
  elderlyUser: '22222222-2222-4222-8222-222222222222',
  elderlyProfile: '33333333-3333-4333-8333-333333333333',
  familyLink: '44444444-4444-4444-8444-444444444444',
  medication1: '55555555-5555-4555-8555-555555555555',
  medication2: '66666666-6666-4666-8666-666666666666',
  schedule1: '77777777-7777-4777-8777-777777777777',
  log1: '88888888-8888-4888-8888-888888888888',
}

const DEMO_EMAILS = ['keluarga.demo@ingatobat.test', 'lansia.demo@ingatobat.test']
const DEMO_INVITE_CODE = 'DEMO-FAMILY-001'
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD
if (!DEMO_PASSWORD) {
  console.error('DEMO_SEED_PASSWORD is required; configure it in the environment before seeding')
  process.exit(1)
}

// Fixed ISO 8601 timestamps (UTC), matching @db.Timestamp(6) / @db.Date semantics.
const NOW = new Date('2026-11-27T00:00:00.000Z')
const BIRTH_DATE = new Date('1950-01-15T00:00:00.000Z')
const SCHEDULE_START = new Date('2026-11-01T00:00:00.000Z')
const LOG_SCHEDULED_AT = new Date('2026-11-27T08:00:00.000Z')
const LOG_TAKEN_AT = new Date('2026-11-27T08:05:00.000Z')

async function cleanup(tx) {
  await tx.medicationLog.deleteMany({
    where: { OR: [{ id: ID.log1 }, { elderlyId: ID.elderlyProfile }] },
  })
  await tx.medicationSchedule.deleteMany({
    where: {
      OR: [{ id: ID.schedule1 }, { medicationId: { in: [ID.medication1, ID.medication2] } }],
    },
  })
  await tx.medication.deleteMany({
    where: {
      OR: [{ id: { in: [ID.medication1, ID.medication2] } }, { elderlyId: ID.elderlyProfile }],
    },
  })
  await tx.familyLink.deleteMany({
    where: { OR: [{ id: ID.familyLink }, { inviteCode: DEMO_INVITE_CODE }] },
  })
  await tx.elderlyProfile.deleteMany({
    where: { OR: [{ id: ID.elderlyProfile }, { userId: ID.elderlyUser }] },
  })
  await tx.user.deleteMany({
    where: {
      OR: [{ id: { in: [ID.familyUser, ID.elderlyUser] } }, { email: { in: DEMO_EMAILS } }],
    },
  })
}

async function main() {
  console.log('Seeding demo data...')
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)

  await prisma.$transaction(async (tx) => {
    await cleanup(tx)

    // 1) Users — one family member and one elderly (lansia)
    await tx.user.createMany({
      data: [
        {
          id: ID.familyUser,
          email: DEMO_EMAILS[0],
          name: 'Budi Santoso',
          phone: '081234567890',
          passwordHash,
          role: 'family',
          createdAt: NOW,
        },
        {
          id: ID.elderlyUser,
          email: DEMO_EMAILS[1],
          name: 'Siti Aminah',
          phone: '081234567891',
          passwordHash,
          role: 'elderly',
          createdAt: NOW,
        },
      ],
    })

    // 2) Elderly profile (one per elderly user)
    await tx.elderlyProfile.create({
      data: {
        id: ID.elderlyProfile,
        userId: ID.elderlyUser,
        name: 'Siti Aminah',
        birthDate: BIRTH_DATE,
        allergies: 'Tidak ada',
        doctorNote: 'Kontrol rutin setiap bulan di puskesmas',
        emergencyPhone: '081234567899',
        createdBy: ID.familyUser,
        createdAt: NOW,
      },
    })

    // 3) Family link (one family)
    await tx.familyLink.create({
      data: {
        id: ID.familyLink,
        elderlyId: ID.elderlyProfile,
        userId: ID.familyUser,
        invitedBy: ID.familyUser,
        inviteCode: DEMO_INVITE_CODE,
        status: 'active',
        relation: 'anak',
        createdAt: NOW,
      },
    })

    // 4) Two medications
    await tx.medication.createMany({
      data: [
        {
          id: ID.medication1,
          elderlyId: ID.elderlyProfile,
          name: 'Paracetamol',
          dosage: '500 mg',
          stockTablets: 30,
          photoUrl: null,
          createdAt: NOW,
        },
        {
          id: ID.medication2,
          elderlyId: ID.elderlyProfile,
          name: 'Amlodipine',
          dosage: '5 mg',
          stockTablets: 20,
          photoUrl: null,
          createdAt: NOW,
        },
      ],
    })

    // 5) One daily schedule (jadwal harian) for the first medication
    await tx.medicationSchedule.create({
      data: {
        id: ID.schedule1,
        medicationId: ID.medication1,
        timeOfDay: '08:00',
        instruction: 'after_meal',
        daysOfWeek: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        active: true,
        startDate: SCHEDULE_START,
        endDate: null,
        createdAt: NOW,
      },
    })

    // 6) One example medication log (log contoh) — taken today
    await tx.medicationLog.create({
      data: {
        id: ID.log1,
        medicationId: ID.medication1,
        elderlyId: ID.elderlyProfile,
        status: 'taken',
        scheduledAt: LOG_SCHEDULED_AT,
        takenAt: LOG_TAKEN_AT,
        reasonSkipped: null,
        createdAt: NOW,
      },
    })
  })

  const [familyLinks, elderlyProfiles, medications, schedules, logs, history] = await Promise.all([
    prisma.familyLink.count({ where: { id: ID.familyLink } }),
    prisma.elderlyProfile.count({ where: { id: ID.elderlyProfile } }),
    prisma.medication.count({ where: { id: { in: [ID.medication1, ID.medication2] } } }),
    prisma.medicationSchedule.count({ where: { id: ID.schedule1 } }),
    prisma.medicationLog.count({ where: { id: ID.log1 } }),
    prisma.scheduleChangeHistory.count(),
  ])

  console.log('Seed counts:')
  console.log(`  family_links       = ${familyLinks}`)
  console.log(`  elderly_profiles   = ${elderlyProfiles}`)
  console.log(`  medications        = ${medications}`)
  console.log(`  medication_schedules = ${schedules}`)
  console.log(`  medication_logs    = ${logs}`)
  console.log(`  schedule_change_history (must be untouched) = ${history}`)

  const ok =
    familyLinks === 1 && elderlyProfiles === 1 && medications === 2 && schedules === 1 && logs === 1
  if (!ok) {
    throw new Error('Seed verification failed: unexpected row counts')
  }

  console.log('Seed completed successfully.')
}

main()
  .catch((err) => {
    console.error('Seed failed:')
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
