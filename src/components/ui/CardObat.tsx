import type { ReactNode } from 'react'

import { BadgeStatus } from '@/components/ui/BadgeStatus'
import type { BadgeStatusProps } from '@/components/ui/BadgeStatus'
import type { ButtonProps } from '@/components/ui/Button'

export type CardObatStatus = BadgeStatusProps['status']

export type CardObatProps = {
  name: string
  dosage: string
  time: string
  status: CardObatStatus
  imagePlaceholder?: string
  action?: ReactNode
}

export function CardObat({ name, dosage, time, status, imagePlaceholder, action }: CardObatProps) {
  return (
    <div className="rounded-card border bg-surface p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div
          className="flex min-h-16 w-16 shrink-0 items-center justify-center rounded-input bg-muted"
          aria-hidden="true"
        >
          {imagePlaceholder ?? '💊'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-surface-foreground">{name}</h3>
            <BadgeStatus status={status} />
          </div>
          <p className="mt-1 text-base text-muted-foreground">{dosage}</p>
          <p className="mt-1 text-sm text-muted-foreground">Waktu: {time}</p>
        </div>
      </div>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export type { ButtonProps }
