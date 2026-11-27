export type DashboardSummaryProps = {
  percentageOnTime: number
  totalMissed: number
  mostMissedMedicine: string
  onRefresh?: () => void
}

export function DashboardSummary({
  percentageOnTime,
  totalMissed,
  mostMissedMedicine,
  onRefresh,
}: DashboardSummaryProps) {
  const percentage = Math.round(percentageOnTime)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-card border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted-foreground">Kepatuhan 7 hari</p>
          <p className="mt-2 text-xl font-bold text-surface-foreground">{percentage}%</p>
          <p className="mt-1 text-sm text-muted-foreground">Tepat waktu</p>
        </div>

        <div className="rounded-card border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted-foreground">Total terlewat</p>
          <p className="mt-2 text-xl font-bold text-error">{totalMissed}</p>
          <p className="mt-1 text-sm text-muted-foreground">Dalam 7 hari</p>
        </div>

        <div className="rounded-card border bg-surface p-5 shadow-sm">
          <p className="text-sm font-medium text-muted-foreground">Paling sering terlewat</p>
          <p className="mt-2 text-lg font-semibold text-surface-foreground">{mostMissedMedicine}</p>
          <p className="mt-1 text-sm text-muted-foreground">Obat</p>
        </div>
      </div>

      {onRefresh && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-button inline-flex items-center justify-center rounded-button bg-snooze px-6 py-3 text-base font-semibold text-snooze-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Refresh
          </button>
        </div>
      )}
    </div>
  )
}
