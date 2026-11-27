'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { validateMedicine, type MedicineFormData } from '@/components/forms/schemas/medicineSchema'

export type { MedicineFormData }

type MedicineFormState = Omit<MedicineFormData, 'dosis' | 'jumlahTablet'> & {
  dosis: string
  jumlahTablet: string
}

export function MedicineForm({ onSubmit }: { onSubmit: (data: MedicineFormData) => void }) {
  const [fields, setFields] = useState<MedicineFormState>({
    namaObat: '',
    dosis: '',
    jumlahTablet: '',
    waktuMinum: 'pagi',
    aturanMakan: undefined,
    jadwalHarian: false,
    jamPengingat: '',
  })

  const [errors, setErrors] = useState<Partial<Record<keyof MedicineFormState, string>>>({})

  const handleChange = (field: keyof MedicineFormState, value: string) => {
    setFields((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const data: MedicineFormData = {
      ...fields,
      dosis: Number(fields.dosis),
      jumlahTablet: Number(fields.jumlahTablet),
    }
    const result = validateMedicine(data)
    if (!result.success) {
      const validationErrors: Partial<Record<keyof MedicineFormState, string>> = {}
      for (const issue of result.error.issues) {
        if (issue.path && issue.path[0] && issue.message) {
          const key = issue.path[0] as keyof MedicineFormState
          validationErrors[key] = issue.message
        }
      }
      setErrors(validationErrors)
      return
    }
    setErrors({})
    onSubmit(data)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="nama-obat"
        label="Nama Obat"
        value={fields.namaObat}
        onChange={(value) => handleChange('namaObat', value)}
        error={errors.namaObat ?? ''}
        helperText="Wajib diisi"
      />

      <Input
        id="dosis"
        label="Dosis (mg)"
        type="number"
        value={fields.dosis}
        onChange={(value) => handleChange('dosis', value)}
        error={errors.dosis ?? ''}
      />

      <Input
        id="jumlah-tablet"
        label="Jumlah Tablet"
        type="number"
        value={fields.jumlahTablet}
        onChange={(value) => handleChange('jumlahTablet', value)}
        error={errors.jumlahTablet ?? ''}
      />

      <div className="space-y-2">
        <label className="text-base font-medium text-surface-foreground">Waktu Minum</label>
        <select
          value={fields.waktuMinum}
          onChange={(e) => handleChange('waktuMinum', e.target.value)}
          className="min-h-input w-full rounded-input border bg-surface px-4 py-3 text-base text-surface-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <option value="pagi">Pagi</option>
          <option value="siang">Siang</option>
          <option value="malam">Malam</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="text-base font-medium text-surface-foreground">Aturan Makan</label>
        <select
          value={fields.aturanMakan ?? 'none'}
          onChange={(e) => handleChange('aturanMakan', e.target.value)}
          className="min-h-input w-full rounded-input border bg-surface px-4 py-3 text-base text-surface-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <option value="sebelum">Sebelum Makan</option>
          <option value="sesudah">Setelah Makan</option>
          <option value="none">Tidak ada</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-base font-medium text-surface-foreground">
          <input
            type="checkbox"
            checked={fields.jadwalHarian ?? false}
            onChange={(e) => setFields((prev) => ({ ...prev, jadwalHarian: e.target.checked }))}
            className="rounded border border-border bg-background px-2 py-1"
          />
          Jadwal harian berulang
        </label>

        {fields.jadwalHarian && (
          <Input
            id="jam-pengingat"
            label="Jam Pengingat"
            value={fields.jamPengingat ?? ''}
            onChange={(value) => handleChange('jamPengingat', value)}
            error={errors.jamPengingat ?? ''}
            helperText="Wajib diisi"
          />
        )}
      </div>

      <Button type="submit" variant="primary">
        Simpan Resep
      </Button>
    </form>
  )
}
