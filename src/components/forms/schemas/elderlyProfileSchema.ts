import { z } from 'zod'

export const elderlyProfileSchema = z.object({
  namaLengkap: z
    .string()
    .min(3, 'Nama lengkap minimal 3 karakter')
    .max(100, 'Nama lengkap maksimal 100 karakter'),
  alamat: z.string().min(5, 'Alamat minimal 5 karakter').max(200, 'Alamat maksimal 200 karakter'),
  noKTP: z
    .string()
    .regex(/^\d{16}$/, 'No KTP harus 16 digit')
    .optional(),
  tanggalLahir: z.date().refine((date) => {
    const today = new Date()
    const birthDate = typeof date === 'object' ? new Date(date) : new Date(date)
    return birthDate <= today
  }, 'Tanggal lahir harus sebelum hari ini'),
  namaKehormatan: z
    .string()
    .optional()
    .refine((val) => val === undefined || val.length <= 50, 'Nama kehormatan maksimal 50 karakter'),
})

export type ElderlyProfileFormData = z.infer<typeof elderlyProfileSchema>

export function validateElderlyProfile(data: ElderlyProfileFormData) {
  return elderlyProfileSchema.safeParse(data)
}
