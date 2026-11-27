import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().min(3, 'Nama minimal 3 karakter').max(100, 'Nama maksimal 100 karakter'),
  email: z.string().email('Email tidak valid').max(255, 'Email maksimal 255 karakter'),
  phone: z
    .string()
    .max(20, 'Telepon maksimal 20 karakter')
    .regex(/^[0-9+\s-]{10,20}$/, 'Format telepon tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  role: z.enum(['family', 'caregiver'], 'Role wajib diisi'),
}).strict()

export type RegisterSchema = z.infer<typeof registerSchema>
