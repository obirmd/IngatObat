import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { apiError, internalError } from '@/lib/apiErrors'
import { MAX_PROFILE_PHOTO_BYTES, removeProfilePhoto, saveProfilePhoto } from '@/lib/profilePhoto'

export async function POST(request: Request) {
  try {
    const session = getSession()
    if (!session.userId) return apiError('Silakan login terlebih dahulu', 401, 'UNAUTHENTICATED')
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) return apiError('Gunakan multipart/form-data', 400, 'INVALID_CONTENT_TYPE')
    const contentLength = Number(request.headers.get('content-length'))
    if (Number.isFinite(contentLength) && contentLength > MAX_PROFILE_PHOTO_BYTES + 64 * 1024) return apiError('Ukuran foto maksimal 2 MB', 400, 'FILE_TOO_LARGE')
    const form = await request.formData()
    if (Array.from(form.keys()).some((key) => key !== 'file')) return apiError('Form hanya boleh berisi field file', 400, 'VALIDATION_ERROR')
    const file = form.get('file')
    if (typeof File === 'undefined' || !(file instanceof File)) return apiError('Foto wajib dipilih', 400, 'VALIDATION_ERROR')
    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, photoUrl: true } })
    if (!user) return apiError('Akun tidak ditemukan', 404, 'NOT_FOUND')
    const saved = await saveProfilePhoto(file)
    try {
      await prisma.user.update({ where: { id: user.id }, data: { photoUrl: saved.photoUrl } })
    } catch (error) {
      await removeProfilePhoto(saved.photoUrl)
      throw error
    }
    await removeProfilePhoto(user.photoUrl, saved.fileName)
    return NextResponse.json({ ok: true, data: { photoUrl: saved.photoUrl } }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'FILE_TOO_LARGE') return apiError('Ukuran foto maksimal 2 MB', 400, 'FILE_TOO_LARGE')
    if (error instanceof Error && error.message === 'INVALID_FILE_TYPE') return apiError('Format foto hanya JPG atau PNG', 400, 'INVALID_FILE_TYPE')
    if (error instanceof Error && error.message === 'INVALID_FILE_CONTENT') return apiError('File bukan gambar JPG atau PNG yang valid', 400, 'INVALID_FILE_CONTENT')
    if (error instanceof Error && error.message === 'EMPTY_FILE') return apiError('Foto kosong, pilih file lain', 400, 'EMPTY_FILE')
    return internalError('account.profile.photo.upload', error)
  }
}
