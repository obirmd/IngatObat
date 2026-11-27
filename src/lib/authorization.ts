import type { SessionPayload } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export type AppRole = SessionPayload['role']

/** Direct elderly account access, or an active family/caregiver FamilyLink. */
export async function canAccessElderly(userId: string, role: AppRole, elderlyId: string): Promise<boolean> {
  const access = role === 'elderly'
    ? { userId }
    : { familyLinks: { some: { userId, status: 'active' as const } } }
  const profile = await prisma.elderlyProfile.findFirst({ where: { id: elderlyId, ...access }, select: { id: true } })
  return profile !== null
}

export async function getAccessibleElderlyIds(userId: string, role: AppRole): Promise<string[]> {
  const access = role === 'elderly'
    ? { userId }
    : { familyLinks: { some: { userId, status: 'active' as const } } }
  const profiles = await prisma.elderlyProfile.findMany({ where: access, select: { id: true } })
  return profiles.map((profile) => profile.id)
}

export function hasRole(role: AppRole, allowed: readonly AppRole[]): boolean {
  return allowed.includes(role)
}
