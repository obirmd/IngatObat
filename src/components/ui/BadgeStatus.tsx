import type { ReactNode } from 'react'

export type BadgeStatusProps = {
  status: 'sudah-minum' | 'menunggu' | 'terlewat' | 'dibatasi-lewati'
  children?: ReactNode
}

const STATUS_STYLES: Record<BadgeStatusProps['status'], { label: string; className: string }> = {
  'sudah-minum': { label: 'Sudah Minum', className: 'bg-success text-success-foreground' },
  menunggu: { label: 'Menunggu', className: 'bg-primary text-primary-foreground' },
  terlewat: { label: 'Terlewat', className: 'bg-error text-error-foreground' },
  'dibatasi-lewati': { label: 'Lewati', className: 'bg-snooze text-snooze-foreground' },
}

export function BadgeStatus({ status, children }: BadgeStatusProps) {
  const { label, className } = STATUS_STYLES[status]

  return (
    <span
      className={`inline-flex items-center rounded-badge px-3 py-1 text-sm font-medium ${className}`}
    >
      {children ?? label}
    </span>
  )
}
