import { z } from 'zod'

export const inviteSchema = z.object({
  kodeUndangan: z.string().regex(/^[A-Za-z0-9]{6}$/, 'Kode undangan harus 6 alfanumerik'),
  namaAnggota: z.string().min(3, 'Nama anggota keluarga minimal 3 karakter'),
  hubungan: z.string().min(1, 'Hubungan wajib diisi'),
})

export type InviteFormData = z.infer<typeof inviteSchema>

export function validateInvite(data: InviteFormData) {
  return inviteSchema.safeParse(data)
}
