export type Medicine = {
  id: string
  name: string
  dosage: string
  schedule: string
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
