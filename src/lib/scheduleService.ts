import type { PrismaClient, Instruction } from '@prisma/client'

const KNOWN_INSTRUCTIONS: Record<string, true> = {
  before_meal: true,
  after_meal: true,
  any: true,
}

export function isKnownInstruction(value: unknown): value is Instruction {
  return typeof value === 'string' && KNOWN_INSTRUCTIONS[value] === true
}

export interface UpdateScheduleInput {
  scheduleId: string
  changedBy: string
  updates: Partial<{
    timeOfDay: string
    instruction: string
    daysOfWeek: string[]
    active: boolean
    startDate: Date | null
    endDate: Date | null
  }>
}

export class ScheduleService {
  constructor(private readonly prisma: PrismaClient) {}

  async updateSchedule(input: UpdateScheduleInput): Promise<void> {
    // The audit log must record every field that actually changed. The DB is
    // the source of truth for old values, so we snapshot before updating.
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.medicationSchedule.findUnique({
        where: { id: input.scheduleId },
      })

      if (!existing) {
        throw new Error(`Schedule ${input.scheduleId} not found`)
      }

      const changes: Array<{
        field: string
        oldValue: string | null
        newValue: string | null
      }> = []

      const instruction = input.updates.instruction
      if (instruction !== undefined && !isKnownInstruction(instruction)) {
        throw new Error(
          `Invalid instruction "${instruction}". Expected one of: before_meal, after_meal, any.`
        )
      }

      const track = (field: string, oldVal: unknown, newVal: unknown) => {
        const oldStr = oldVal != null ? JSON.stringify(oldVal) : null
        const newStr = newVal != null ? JSON.stringify(newVal) : null
        if (oldStr !== newStr) {
          changes.push({ field, oldValue: oldStr, newValue: newStr })
        }
      }

      track('timeOfDay', existing.timeOfDay, input.updates.timeOfDay)
      track('instruction', existing.instruction, instruction)
      track('daysOfWeek', existing.daysOfWeek, input.updates.daysOfWeek)
      track('active', existing.active, input.updates.active)
      track('startDate', existing.startDate, input.updates.startDate)
      track('endDate', existing.endDate, input.updates.endDate)

      await tx.medicationSchedule.update({
        where: { id: input.scheduleId },
        data: {
          ...(input.updates.timeOfDay !== undefined && { timeOfDay: input.updates.timeOfDay }),
          ...(instruction !== undefined && { instruction }),
          ...(input.updates.daysOfWeek !== undefined && { daysOfWeek: input.updates.daysOfWeek }),
          ...(input.updates.active !== undefined && { active: input.updates.active }),
          ...(input.updates.startDate !== undefined && { startDate: input.updates.startDate }),
          ...(input.updates.endDate !== undefined && { endDate: input.updates.endDate }),
        },
      })

      for (const change of changes) {
        await tx.scheduleChangeHistory.create({
          data: {
            scheduleId: input.scheduleId,
            changedBy: input.changedBy,
            field: change.field,
            oldValue: change.oldValue,
            newValue: change.newValue,
          },
        })
      }
    })
  }
}
