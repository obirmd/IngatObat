'use client'

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews'
import { useApiResource } from '@/components/app/useApiResource'
import { useState } from 'react'

type Profile = { id: string; name: string }
type Period = { adherencePercentage: number; total: number; taken: number; missed: number; skipped: number; mostMissedMedication: { name: string; elderlyName: string; missed: number } | null }
type Adherence = { last7Days: Period; last30Days: Period }

export default function AdherencePage() {
  const profiles = useApiResource<Profile[]>('/api/elderly')
  const [elderlyId, setElderlyId] = useState('')
  const url = elderlyId ? `/api/dashboard/adherence?elderlyId=${encodeURIComponent(elderlyId)}` : '/api/dashboard/adherence'
  const { data, loading, error, retry } = useApiResource<Adherence>(url)
  return <div className="page-stack"><section className="page-lead page-lead--split"><div><span className="app-eyebrow">PEMANTAUAN</span><h2>Kepatuhan minum obat</h2><p>Ringkasan berdasarkan catatan minum obat yang tersimpan.</p></div>{(profiles.data?.length ?? 0) > 1 && <label className="profile-select"><span>Filter lansia</span><select value={elderlyId} onChange={(event) => setElderlyId(event.target.value)}><option value="">Semua lansia</option>{profiles.data?.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>}</section>
    {loading ? <LoadingState label="Menghitung ringkasan…" /> : error ? <ErrorState description={error} action={{ label: 'Coba lagi', onClick: retry }} /> : !data || (!data.last7Days.total && !data.last30Days.total) ? <EmptyState title="Belum ada catatan kepatuhan" description="Ringkasan akan tersedia setelah jadwal memiliki catatan minum." /> : <div className="period-grid">{([['7 hari terakhir', data.last7Days], ['30 hari terakhir', data.last30Days]] as const).map(([label, period]) => <article className="period-card" key={label}><span className="app-eyebrow">{label.toUpperCase()}</span><strong className="period-rate">{period.adherencePercentage}%</strong><span className="period-caption">tepat waktu</span><div className="period-counts"><Count label="Diminum" value={period.taken} /><Count label="Terlewat" value={period.missed} /><Count label="Dilewati" value={period.skipped} /></div><p className="period-missed">Paling sering terlewat <strong>{period.mostMissedMedication?.name ?? '—'}</strong>{period.mostMissedMedication && <small> · {period.mostMissedMedication.elderlyName}</small>}</p></article>)}</div>}
  </div>
}

function Count({ label, value }: { label: string; value: number }) { return <div><strong>{value}</strong><span>{label}</span></div> }
