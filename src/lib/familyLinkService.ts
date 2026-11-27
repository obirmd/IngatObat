import { LinkStatus } from '@prisma/client'
import type { PrismaClient } from '@prisma/client'

/**
 * Maksimal 5 anggota keluarga *active* per lansia.
 */
export const MAX_FAMILY_LINKS_PER_ELDERLY = 5

export interface CreateFamilyLinkInput {
  elderlyId: string
  userId: string
  invitedBy?: string
  inviteCode: string
  relation: string
}

export type AddFamilyLinkResult =
  | {
      ok: true
      link: {
        id: string
        elderlyId: string
        userId: string
        inviteCode: string
        status: 'pending'
        relation: string
        createdAt: string
      }
    }
  | {
      ok: false
      activeCount: number
    }

export class FamilyLinkService {
  constructor(private readonly prisma: PrismaClient) {}

  async addFamilyLink(data: CreateFamilyLinkInput): Promise<AddFamilyLinkResult> {
    return this.prisma.$transaction(async (tx) => {
      const activeCount = await tx.familyLink.count({
        where: {
          elderlyId: data.elderlyId,
          status: LinkStatus.active,
        },
      })

      if (activeCount >= MAX_FAMILY_LINKS_PER_ELDERLY) {
        return { ok: false, activeCount }
      }

      const created = await tx.familyLink.create({
        data: {
          elderlyId: data.elderlyId,
          userId: data.userId,
          invitedBy: data.invitedBy ?? data.userId,
          inviteCode: data.inviteCode,
          relation: data.relation,
          status: LinkStatus.pending,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })

      return {
        ok: true,
        link: {
          ...created,
          userId: created.userId!,
          createdAt: created.createdAt.toISOString(),
          status: 'pending' as const,
        },
      }
    })
  }
}
