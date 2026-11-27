import { BadgeStatus } from './BadgeStatus'
import type { BadgeStatusProps } from './BadgeStatus'
import { Button } from './Button'

export type DashboardTodayMedicine = {
  name: string
  dosage: string
  time: string
  lastTaken: string
  status: BadgeStatusProps['status']
}

export type DashboardTodayProps = {
  medicines: DashboardTodayMedicine[]
  error?: string
  onRetry?: () => void
}

export function DashboardToday({ medicines, error, onRetry }: DashboardTodayProps) {
  if (error) {
    return (
      <div className="rounded-card border bg-surface p-5 shadow-sm">
        <p className="text-base text-error">{error}</p>
        {onRetry && (
          <div className="mt-4">
            <Button variant="snooze" onClick={onRetry}>
              Coba lagi
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {medicines.length === 0 ? (
        <div className="rounded-card border bg-surface p-5 text-center shadow-sm">
          <p className="text-base text-muted-foreground">Tidak ada obat minum hari ini</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {medicines.map((med, index) => (
            <div key={index} className="rounded-card border bg-surface p-5 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="flex min-h-16 w-16 shrink-0 items-center justify-center rounded-input bg-muted"
                  aria-hidden="true"
                >
                  💊
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-surface-foreground">{med.name}</h3>
                    <BadgeStatus status={med.status} />
                  </div>
                  <p className="mt-1 text-base text-muted-foreground">{med.dosage}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Waktu: {med.time}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Terakhir: {med.lastTaken}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
