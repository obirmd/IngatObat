'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { validateInvite, type InviteFormData } from '@/components/forms/schemas/inviteSchema'

export type { InviteFormData }

export function InviteForm({ onSubmit }: { onSubmit: (data: InviteFormData) => void }) {
  const [fields, setFields] = useState<InviteFormData>({
    kodeUndangan: '',
    namaAnggota: '',
    hubungan: '',
  })

  const [errors, setErrors] = useState<Partial<Record<keyof InviteFormData, string>>>({})

  const handleChange = (field: keyof InviteFormData, value: string) => {
    setFields((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const result = validateInvite(fields)
    if (!result.success) {
      const validationErrors: Partial<Record<keyof InviteFormData, string>> = {}
      for (const issue of result.error.issues) {
        if (issue.path && issue.path[0] && issue.message) {
          const key = issue.path[0] as keyof InviteFormData
          validationErrors[key] = issue.message
        }
      }
      setErrors(validationErrors)
      return
    }
    setErrors({})
    onSubmit(fields)
  }

  return (
    <section className="space-y-6">
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <h2 className="mb-2 text-sm font-semibold text-blue-900">Bagikan Kode Undangan</h2>
        <div className="flex items-center gap-2">
          <code className="rounded bg-blue-100 px-2 py-1 font-mono text-sm text-blue-800">
            OBAT-9X4K21
          </code>
          <Button type="button">Salin</Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="kode-undangan"
          label="Kode Undangan"
          value={fields.kodeUndangan}
          onChange={(value) => handleChange('kodeUndangan', value)}
          error={errors.kodeUndangan ?? ''}
          helperText="Wajib diisi"
        />

        <Input
          id="nama-anggota"
          label="Nama Anggota Keluarga *"
          value={fields.namaAnggota}
          onChange={(value) => handleChange('namaAnggota', value)}
          error={errors.namaAnggota ?? ''}
          helperText="Wajib diisi"
        />

        <Input
          id="hubungan"
          label="Hubungan dengan Lansia *"
          value={fields.hubungan}
          onChange={(value) => handleChange('hubungan', value)}
          error={errors.hubungan ?? ''}
          helperText="Wajib diisi"
        />

        <Button type="submit" variant="primary">
          Undang Anggota
        </Button>
      </form>
    </section>
  )
}
