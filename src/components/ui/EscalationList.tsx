import { BadgeStatus } from './BadgeStatus'
import type { BadgeStatusProps } from './BadgeStatus'
import { Button } from './Button'

export type EscalationReason = 'lupa' | 'mual' | 'obat habis'

export type EscalationItem = {
  medicineName: string
  timeMissed: string
  reason: EscalationReason
  timeAgo: string
}

export type EscalationListProps = {
  escalations: EscalationItem[]
  error?: string
  onAcknowledge?: (reason: EscalationReason) => void
  onRetry?: () => void
}

const REASON_LABEL: Record<EscalationReason, string> = {
  lupa: 'Lupa',
  mual: 'Mual',
  'obat habis': 'Obat habis',
}

const REASON_STATUS: Record<EscalationReason, BadgeStatusProps['status']> = {
  lupa: 'terlewat',
  mual: 'menunggu',
  'obat habis': 'dibatasi-lewati',
}

export function EscalationList({
  escalations,
  error,
  onAcknowledge,
  onRetry,
}: EscalationListProps) {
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
    <div className="space-y-3">
      {escalations.length === 0 ? (
        <div className="rounded-card border bg-surface p-5 text-center shadow-sm">
          <p className="text-base text-muted-foreground">Tidak ada notifikasi escalasi</p>
        </div>
      ) : (
        <div className="space-y-2">
          {escalations.map((esc, index) => (
            <div
              key={index}
              className="flex items-start gap-3 rounded-card border bg-surface p-4 shadow-sm"
            >
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-input bg-muted"
                aria-hidden="true"
              >
                {esc.reason === 'lupa' ? '❓' : esc.reason === 'mual' ? '🤢' : '💊'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-sm font-medium text-surface-foreground">
                    {esc.medicineName}
                  </h3>
                  <BadgeStatus status={REASON_STATUS[esc.reason]}>
                    {REASON_LABEL[esc.reason]}
                  </BadgeStatus>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Waktu terlewat: {esc.timeMissed}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{esc.timeAgo}</p>
              </div>
              {onAcknowledge && (
                <Button
                  variant="snooze"
                  onClick={() => onAcknowledge(esc.reason)}
                  className="ml-2 px-3 py-2 text-sm"
                >
                  Setujui
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
