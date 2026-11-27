import { unlink } from 'fs/promises'
import path from 'path'

export const MEDICATION_UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads')
export const MAX_MEDICATION_PHOTO_BYTES = 2 * 1024 * 1024

/** Extracts the managed UUID-named photo file from a `/uploads/<uuid>.<ext>` URL. */
export function getManagedUploadFileName(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null
  const match = photoUrl.match(/^\/uploads\/([0-9a-f-]{36}\.(?:jpg|png))$/i)
  return match?.[1] ?? null
}

/** Deletes a previously uploaded medication photo file from `/public/uploads` if managed. */
export async function removeManagedUpload(photoUrl: string | null | undefined, keepFileName?: string): Promise<void> {
  const fileName = getManagedUploadFileName(photoUrl)
  if (!fileName || fileName === keepFileName) return
  await unlink(path.join(MEDICATION_UPLOAD_DIR, fileName)).catch(() => undefined)
}
