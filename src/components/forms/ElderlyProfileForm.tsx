'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import {
  validateElderlyProfile,
  type ElderlyProfileFormData,
} from '@/components/forms/schemas/elderlyProfileSchema'
export type { ElderlyProfileFormData } from './schemas/elderlyProfileSchema'

export function ElderlyProfileForm({
  onSubmit,
}: {
  onSubmit: (data: ElderlyProfileFormData) => void
}) {
  const [fields, setFields] = useState<ElderlyProfileFormData>({
    namaLengkap: '',
    alamat: '',
    noKTP: '',
    tanggalLahir: new Date(),
    namaKehormatan: undefined,
  })

  const [errors, setErrors] = useState<Partial<Record<keyof ElderlyProfileFormData, string>>>({})

  const handleChange = (field: keyof ElderlyProfileFormData, value: string | Date | undefined) => {
    setFields((prev) => {
      if (field === 'tanggalLahir') {
        return { ...prev, [field]: value as Date }
      }
      return { ...prev, [field]: value as unknown }
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = validateElderlyProfile(fields as ElderlyProfileFormData)
    if (!result.success) {
      const validationErrors: Partial<Record<keyof ElderlyProfileFormData, string>> = {}
      for (const issue of result.error.issues) {
        if (issue.path && issue.path[0] && issue.message) {
          const key = issue.path[0] as keyof ElderlyProfileFormData
          validationErrors[key] = issue.message
        }
      }
      setErrors(validationErrors)
      return
    }
    onSubmit(fields as ElderlyProfileFormData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="nama-lengkap"
        label="Nama Lengkap"
        value={fields.namaLengkap}
        onChange={(value) => handleChange('namaLengkap', value)}
        error={errors.namaLengkap ?? ''}
        helperText="Wajib diisi"
      />

      <Input
        id="alamat"
        label="Alamat"
        value={fields.alamat}
        onChange={(value) => handleChange('alamat', value)}
        error={errors.alamat ?? ''}
        helperText="Wajib diisi"
      />

      <Input
        id="no-ktp"
        label="No KTP"
        type="text"
        value={fields.noKTP ?? ''}
        onChange={(value) => handleChange('noKTP', value)}
        error={errors.noKTP ?? ''}
        helperText="16 digit"
      />

      <div className="space-y-2">
        <label className="text-base font-medium text-surface-foreground">Tanggal Lahir</label>
        <input
          type="date"
          value={
            fields.tanggalLahir instanceof Date
              ? fields.tanggalLahir.toISOString().split('T')[0]
              : ''
          }
          onChange={(e) => handleChange('tanggalLahir', new Date(e.target.value))}
          className="min-h-input w-full rounded-input border bg-surface px-4 py-3 text-base text-surface-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        />
      </div>

      <Input
        id="nama-kehormatan"
        label="Nama Kehormatan"
        value={fields.namaKehormatan ?? ''}
        onChange={(value) => handleChange('namaKehormatan', value)}
        error={errors.namaKehormatan ?? ''}
        helperText="Opsional"
      />

      <Button type="submit" variant="primary">
        Simpan Profil
      </Button>
    </form>
  )
}
