import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession } from '@/lib/auth'
import { canAccessElderly } from '@/lib/authorization'
import { apiError, internalError, validationError } from '@/lib/apiErrors'
import {
  MAX_MEDICATION_PHOTO_BYTES,
  MEDICATION_UPLOAD_DIR,
  removeManagedUpload,
} from '@/lib/medicationPhoto'
import { prisma } from '@/lib/prisma'

const MAX_MULTIPART_SIZE = MAX_MEDICATION_PHOTO_BYTES + 64 * 1024
const uploadSchema = z
  .object({
    file: z
      .custom<File>(
        (value): value is File => typeof File !== 'undefined' && value instanceof File,
        'Foto kemasan wajib dipilih'
      )
      .refine((file) => file.size > 0, 'File kosong')
      .refine((file) => file.size <= MAX_MEDICATION_PHOTO_BYTES, 'Ukuran foto maksimal 2 MB')
      .refine(
        (file) => ['image/jpeg', 'image/png'].includes(file.type),
        'Format foto hanya JPG atau PNG'
      ),
  })
  .strict()

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = getSession()
    if (!session.userId || !session.role) return apiError('Unauthenticated', 401, 'UNAUTHENTICATED')
    const idResult = z.string().uuid('ID obat harus UUID').safeParse(params.id)
    if (!idResult.success) return validationError(idResult.error.issues)
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) {
      return apiError('Gunakan multipart/form-data untuk mengunggah foto', 400, 'INVALID_CONTENT_TYPE', [
        { field: 'content-type', message: 'Content-Type harus multipart/form-data' },
      ])
    }
    const contentLength = Number(request.headers.get('content-length'))
    if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_SIZE) {
      return apiError('Ukuran unggahan maksimal 2 MB', 400, 'FILE_TOO_LARGE', [
        { field: 'file', message: 'Ukuran foto maksimal 2 MB' },
      ])
    }

    const medication = await prisma.medication.findUnique({
      where: { id: params.id },
      select: { id: true, elderlyId: true, photoUrl: true },
    })
    if (!medication || !(await canAccessElderly(session.userId, session.role, medication.elderlyId))) {
      return apiError('Obat tidak ditemukan atau tidak dapat diakses', 404, 'NOT_FOUND')
    }

    const form = await request.formData()
    const entries = Array.from(form.entries())
    if (entries.some(([key]) => key !== 'file')) {
      return apiError('Form hanya boleh berisi field file', 400, 'VALIDATION_ERROR', [
        { field: 'body', message: 'Field yang diperbolehkan hanya file' },
      ])
    }
    const parsed = uploadSchema.safeParse({ file: form.get('file') })
    if (!parsed.success) return validationError(parsed.error.issues)
    const file = parsed.data.file
    const bytes = Buffer.from(await file.arrayBuffer())
    const isPng =
      file.type === 'image/png' &&
      bytes.length >= 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    const isJpeg =
      file.type === 'image/jpeg' &&
      bytes.length >= 4 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    if (!isPng && !isJpeg) {
      return apiError('Isi file tidak cocok dengan format JPG atau PNG', 400, 'INVALID_FILE_CONTENT', [
        { field: 'file', message: 'File bukan gambar JPG atau PNG yang valid' },
      ])
    }

    const fileName = `${randomUUID()}.${isPng ? 'png' : 'jpg'}`
    const photoUrl = `/uploads/${fileName}`
    const diskPath = path.join(MEDICATION_UPLOAD_DIR, fileName)
    await mkdir(MEDICATION_UPLOAD_DIR, { recursive: true, mode: 0o755 })
    await writeFile(diskPath, bytes, { flag: 'wx', mode: 0o644 })
    try {
      await prisma.medication.update({ where: { id: medication.id }, data: { photoUrl } })
    } catch (error) {
      await unlink(diskPath).catch(() => undefined)
      throw error
    }
    await removeManagedUpload(medication.photoUrl, fileName)
    return NextResponse.json(
      { ok: true, data: { photoUrl, size: file.size, contentType: isPng ? 'image/png' : 'image/jpeg' } },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof TypeError) return apiError('Request upload tidak valid', 400, 'INVALID_UPLOAD')
    return internalError('medications.package-photo.upload', error)
  }
}
