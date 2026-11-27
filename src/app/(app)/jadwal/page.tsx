'use client'

import { useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { useApiResource } from '@/components/app/useApiResource'

type Profile = { id: string; name: string }
type Schedule = { scheduleId: string; elderlyId: string; elderlyName: string; medicationName: string; dosage: string; timeOfDay: string; instruction: string; status: string }
type TodayResponse = { date: string; data: Schedule[] }

export default function SchedulePage() {
  const profiles = useApiResource<Profile[]>('/api/elderly')
  const [elderlyId, setElderlyId] = useState('')
  const scheduleUrl = elderlyId ? `/api/schedules/today?elderlyId=${encodeURIComponent(elderlyId)}` : '/api/schedules/today'
  const { data, loading, error, retry } = useApiResource<TodayResponse>(scheduleUrl)
  const items = data?.data ?? []
  return <div className="page-stack"><section className="page-lead page-lead--split"><div><span className="app-eyebrow">JADWAL OBAT</span><h2>Jadwal hari ini</h2><p>{data?.date ? `Jadwal berulang untuk ${data.date}.` : 'Waktu minum dan status konfirmasi obat.'}</p></div>{(profiles.data?.length ?? 0) > 1 && <label className="profile-select"><span>Filter lansia</span><select value={elderlyId} onChange={(event) => setElderlyId(event.target.value)}><option value="">Semua lansia</option>{profiles.data?.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}</section>
    {loading ? <LoadingState label="Memuat jadwal…" /> : error ? <ErrorState description={error} action={{ label: 'Coba lagi', onClick: retry }} /> : !items.length ? <EmptyState title="Jadwal masih kosong" description="Jadwal aktif untuk hari ini akan muncul di sini." /> : <div className="schedule-list">{items.map((item) => <article className="schedule-row" key={item.scheduleId}><span className="schedule-time">{item.timeOfDay}</span><div className="schedule-row__copy"><div><span className="schedule-row__detail-label">Nama obat</span><h3>{item.medicationName}</h3></div><div><span className="schedule-row__detail-label">Untuk lansia</span><p>{item.elderlyName}</p></div><div><span className="schedule-row__detail-label">Dosis yang diminum</span><p>{item.dosage}</p><small className="schedule-row__instruction">{instructionLabel(item.instruction)}</small></div></div><span className={`status-pill status-pill--${item.status}`}>{item.status === 'taken' ? 'Sudah diminum' : item.status === 'missed' ? 'Terlewat' : item.status === 'skipped' ? 'Dilewati' : 'Menunggu'}</span></article>)}</div>}
  </div>
}

function instructionLabel(value: string) {
  if (value === 'before_meal') return 'Sebelum makan'
  if (value === 'after_meal') return 'Sesudah makan'
  return 'Bebas'
}
