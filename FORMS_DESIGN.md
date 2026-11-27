# Forms Design - IngatObat

## Mode Lansia

`.mode-lansia` swaps font sizes and touch targets for elderly-friendly UI:

- Base font: `16px` → `20px`
- Touch/height targets: `44px` → `64px`

Apply `mode-lansia` on a parent container to scale form controls consistently.

---

## 1. ElderlyProfileForm

### Wireframe

```text
+------------------------------------------+
| Nama Lengkap *                           |
| [____________________________________]   |
| helper: Wajib diisi                      |
|                                          |
| Alamat *                                 |
| [____________________________________]   |
| helper: Wajib diisi                      |
|                                          |
| No KTP                                   |
| [____________________________________]   |
| helper: Opsional                         |
|                                          |
| Tanggal Lahir *                          |
| [dd/mm/yyyy___________________________]  |
|                                          |
| Nama Kehormatan                          |
| [____________________________________]   |
| helper: Opsional (mis. Pak, Bu, Eyang)   |
|                                          |
| [ Simpan Profil ]                        |
+------------------------------------------+
```

### Fill Flow

1. User isi nama lengkap dan alamat.
2. Opsional: isi No KTP dan nama kehormatan.
3. Pilih tanggal lahir.
4. Submit → `validateElderlyProfile` via Zod `safeParse`.
5. Error per-field ditampilkan; sukses memanggil `onSubmit(data)`.

### Field List & Validation

| Field            | Type   | Required | Validation         | Error                                                                    |
| ---------------- | ------ | -------: | ------------------ | ------------------------------------------------------------------------ |
| `namaLengkap`    | string |      yes | min 3, max 100     | "Nama lengkap minimal 3 karakter" / "Nama lengkap maksimal 100 karakter" |
| `alamat`         | string |      yes | min 5, max 200     | "Alamat minimal 5 karakter" / "Alamat maksimal 200 karakter"             |
| `noKTP`          | string |       no | regex `/^\d{16}$/` | "No KTP harus 16 digit"                                                  |
| `tanggalLahir`   | date   |      yes | <= today           | "Tanggal lahir harus sebelum hari ini"                                   |
| `namaKehormatan` | string |       no | max 50             | "Nama kehormatan maksimal 50 karakter"                                   |

### Zod Schema

```ts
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
```

---

## 2. MedicineForm

### Wireframe

```text
+------------------------------------------+
| Nama Obat *                              |
| [____________________________________]   |
|                                          |
| Dosis (mg) *                             |
| [____________________________________]   |
|                                          |
| Jumlah Tablet *                          |
| [____________________________________]   |
|                                          |
| Waktu Minum *                            |
| [ pagi | siang | malam            v ]    |
|                                          |
| Aturan Makan                             |
| [ -- Pilih --                     v ]    |
|                                          |
| Jadwal Harian                            |
| [ ] Aktifkan pengingat harian            |
| Jam Pengingat (muncul saat aktif)        |
| [HH:MM_______________________________]   |
|                                          |
| [ Simpan Resep ]                         |
+------------------------------------------+
```

### Fill Flow

1. Isi nama obat, dosis, jumlah tablet.
2. Pilih waktu minum; opsional pilih aturan makan.
3. Jika jadwal harian aktif, isi jam pengingat.
4. Submit → `validateMedicine` via Zod `safeParse`.
5. Error per-field/refine ditampilkan; sukses memanggil `onSubmit(data)`.

### Field List & Validation

| Field          | Type            |    Required | Validation                        | Error                                                              |
| -------------- | --------------- | ----------: | --------------------------------- | ------------------------------------------------------------------ |
| `namaObat`     | string          |         yes | min 3, max 100                    | "Nama obat minimal 3 karakter" / "Nama obat maksimal 100 karakter" |
| `dosis`        | number (coerce) |         yes | min 1, integer/bulat              | "Dosis minimal 1 mg" / "Dosis harus berupa angka bulat"            |
| `jumlahTablet` | number (coerce) |         yes | int, min 1                        | "Jumlah tablet minimal 1"                                          |
| `waktuMinum`   | enum            |         yes | `pagi \| siang \| malam`          | "Waktu minum tidak valid"                                          |
| `aturanMakan`  | enum            |          no | `sebelum \| sesudah \| none`      | "Aturan makan tidak valid"                                         |
| `jadwalHarian` | boolean         |          no | -                                 | -                                                                  |
| `jamPengingat` | string          | conditional | required when `jadwalHarian` true | "Jam pengingat wajib diisi saat jadwal harian aktif"               |

### Zod Schema

```ts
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
```

---

## 3. InviteForm

### Wireframe

```text
+------------------------------------------+
| Bagikan Kode Undangan                    |
| [ OBAT-9X4K21 ] [ Salin ]               |
+------------------------------------------+

+------------------------------------------+
| Kode Undangan                            |
| [____________________________________]   |
| helper: Wajib diisi                      |
|                                          |
| Nama Anggota Keluarga *                  |
| [____________________________________]   |
| helper: Wajib diisi                      |
|                                          |
| Hubungan dengan Lansia *                 |
| [____________________________________]   |
| helper: Wajib diisi                      |
|                                          |
| [ Undang Anggota ]                       |
+------------------------------------------+
```

### Fill Flow

1. User lihat kode undangan display card, opsional salin.
2. Isi kode undangan, nama anggota keluarga, hubungan.
3. Submit → `validateInvite` via Zod `safeParse`.
4. Error per-field ditampilkan; sukses memanggil `onSubmit(data)`.

### Field List & Validation

| Field          | Type   | Required | Validation                 | Error                                      |
| -------------- | ------ | -------: | -------------------------- | ------------------------------------------ |
| `kodeUndangan` | string |      yes | regex `/^[A-Za-z0-9]{6}$/` | "Kode undangan harus 6 alfanumerik"        |
| `namaAnggota`  | string |      yes | min 3                      | "Nama anggota keluarga minimal 3 karakter" |
| `hubungan`     | string |      yes | min 1                      | "Hubungan wajib diisi"                     |

### Zod Schema

```ts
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
```

---

## Usage Example

```tsx
'use client'

import {
  ElderlyProfileForm,
  MedicineForm,
  InviteForm,
  type ElderlyProfileFormData,
  type MedicineFormData,
  type InviteFormData,
} from '@/components/forms'

export default function FormsPage() {
  const handleElderlySubmit = (data: ElderlyProfileFormData) => {
    console.log('elderly profile', data)
  }

  const handleMedicineSubmit = (data: MedicineFormData) => {
    console.log('medicine', data)
  }

  const handleInviteSubmit = (data: InviteFormData) => {
    console.log('invite', data)
  }

  return (
    <main className="space-y-10 p-6">
      <section>
        <h1 className="text-xl font-semibold mb-4">Profil Lansia</h1>
        <ElderlyProfileForm onSubmit={handleElderlySubmit} />
      </section>

      <section>
        <h1 className="text-xl font-semibold mb-4">Tambah Obat</h1>
        <MedicineForm onSubmit={handleMedicineSubmit} />
      </section>

      <section>
        <h1 className="text-xl font-semibold mb-4">Undang Anggota Keluarga</h1>
        <InviteForm onSubmit={handleInviteSubmit} />
      </section>
    </main>
  )
}
```
