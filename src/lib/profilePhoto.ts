import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'

export const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024
const uploadDir = path.join(process.cwd(), 'public', 'uploads')

export async function saveProfilePhoto(file: File) {
  if (file.size < 1) throw new Error('EMPTY_FILE')
  if (file.size > MAX_PROFILE_PHOTO_BYTES) throw new Error('FILE_TOO_LARGE')
  if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('INVALID_FILE_TYPE')
  const bytes = Buffer.from(await file.arrayBuffer())
  const png = file.type === 'image/png' && bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const jpeg = file.type === 'image/jpeg' && bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (!png && !jpeg) throw new Error('INVALID_FILE_CONTENT')
  const fileName = `${randomUUID()}.${png ? 'png' : 'jpg'}`
  await mkdir(uploadDir, { recursive: true, mode: 0o755 })
  await writeFile(path.join(uploadDir, fileName), bytes, { flag: 'wx', mode: 0o644 })
  return { photoUrl: `/uploads/${fileName}`, fileName }
}

export async function removeProfilePhoto(photoUrl: string | null | undefined, keepFileName?: string) {
  const fileName = photoUrl?.match(/^\/uploads\/([0-9a-f-]{36}\.(?:jpg|png))$/i)?.[1]
  if (fileName && fileName !== keepFileName) await unlink(path.join(uploadDir, fileName)).catch(() => undefined)
}
