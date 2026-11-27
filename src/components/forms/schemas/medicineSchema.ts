import { z } from 'zod'

export const medicineSchema = z
  .object({
    namaObat: z
      .string()
      .min(3, 'Nama obat minimal 3 karakter')
      .max(100, 'Nama obat maksimal 100 karakter'),
    dosis: z.coerce
      .number()
      .min(1, 'Dosis minimal 1 mg')
      .refine((val) => Number.isInteger(val) || val % 1 === 0, 'Dosis harus berupa angka bulat'),
    jumlahTablet: z.coerce.number().int().min(1, 'Jumlah tablet minimal 1'),
    waktuMinum: z.enum(['pagi', 'siang', 'malam'], { error: 'Waktu minum tidak valid' }),
    aturanMakan: z
      .enum(['sebelum', 'sesudah', 'none'], { error: 'Aturan makan tidak valid' })
      .optional(),
    jadwalHarian: z.boolean().optional(),
    jamPengingat: z.string().min(1, 'Jam pengingat wajib diisi').optional(),
  })
  .refine(
    (data) => {
      if (data.jadwalHarian && (!data.jamPengingat || data.jamPengingat === '')) {
        return false
      }
      return true
    },
    {
      message: 'Jam pengingat wajib diisi saat jadwal harian aktif',
      path: ['jamPengingat'],
    }
  )

export type MedicineFormData = z.infer<typeof medicineSchema>

export function validateMedicine(data: MedicineFormData) {
  return medicineSchema.safeParse(data)
}
