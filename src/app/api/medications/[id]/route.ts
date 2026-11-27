import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { canAccessElderly } from '@/lib/authorization'
import { internalError, invalidJsonError, validationError } from '@/lib/apiErrors'
import { removeManagedUpload } from '@/lib/medicationPhoto'

const patchSchema = z.object({
  elderlyId: z.string().uuid('ID lansia harus UUID').optional(),
  name: z.string().trim().min(1, 'Nama wajib diisi').max(100).optional(),
  dosage: z.string().trim().min(1, 'Dosis wajib diisi').max(50).optional(),
  stockTablets: z.number().int().min(0).nullable().optional(),
  photoUrl: z.null().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Setidaknya satu field harus diubah')

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return NextResponse.json({ ok: false, error: 'Unauthenticated' }, { status: 401 })
    const id = z.string().uuid('ID obat harus UUID').safeParse(params.id)
    if (!id.success) return validationError(id.error.issues)
    const parsed = patchSchema.safeParse(await request.json())
    if (!parsed.success) return validationError(parsed.error.issues)

    const medication = await prisma.medication.findFirst({ where: { id: params.id }, select: { id: true, elderlyId: true, stockTablets: true, photoUrl: true } })
    if (medication && !(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', medication.elderlyId))) {
      return NextResponse.json({ ok: false, error: 'Obat tidak ditemukan atau tidak dapat diakses' }, { status: 404 })
    }
    if (!medication) return NextResponse.json({ ok: false, error: 'Obat tidak ditemukan atau tidak dapat diakses' }, { status: 404 })
    const { elderlyId, name, dosage, stockTablets, photoUrl } = parsed.data
    if (elderlyId && elderlyId !== medication.elderlyId && !(await canAccessElderly(session.userId, session.role as 'family' | 'elderly' | 'caregiver', elderlyId))) {
      return NextResponse.json({ ok: false, error: 'Lansia tujuan tidak ditemukan atau tidak dapat diakses' }, { status: 403 })
    }
    const stockWasChanged = stockTablets !== undefined && stockTablets !== medication.stockTablets
    const elderlyWasChanged = elderlyId !== undefined && elderlyId !== medication.elderlyId
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.medication.update({ where: { id: medication.id }, data: {
        ...(elderlyId !== undefined ? { elderlyId } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(dosage !== undefined ? { dosage } : {}),
        ...(stockTablets !== undefined ? { stockTablets } : {}),
        ...(photoUrl !== undefined ? { photoUrl } : {}),
        ...(stockWasChanged && (stockTablets === null || stockTablets > 20) ? { lowStockNotified: false } : {}),
      } })
      if (elderlyWasChanged) {
        await tx.medicationLog.updateMany({ where: { medicationId: medication.id }, data: { elderlyId } })
      }
      if (stockWasChanged) {
        await tx.notification.updateMany({
          where: { recipientId: medication.elderlyId, relatedMedicationId: medication.id, type: 'low_stock', read: false },
          data: { read: true },
        })
      }
      return saved
    })
    if (photoUrl === null) {
      await removeManagedUpload(medication.photoUrl)
    }
    return NextResponse.json({ ok: true, data: updated })
  } catch (error) {
    if (error instanceof SyntaxError) return invalidJsonError()
    return internalError('medications.update', error)
  }
}
