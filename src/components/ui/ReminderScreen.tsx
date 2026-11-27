'use client'

import { useEffect, useRef, useState } from 'react'

type FoodRule = 'before' | 'after' | 'empty'

export interface ReminderScreenProps {
  medicineName: string
  dosage: string
  time: string
  foodRule: FoodRule
  imagePlaceholder?: string
  onConfirm: (timestamp: number) => void
  onSkip: (reason: string) => void
  isConfirmed?: boolean
  // isSnoozed is intentionally unused: the parent owns the snooze state and
  // re-mounts/re-triggers this panel when the next reminder fires.
  isSnoozed?: boolean
}

export function ReminderScreen({
  medicineName,
  dosage,
  time,
  foodRule,
  imagePlaceholder,
  onConfirm,
  onSkip,
  isConfirmed = false,
}: ReminderScreenProps) {
  const firstButtonRef = useRef<HTMLButtonElement>(null)
  const [justSkipped, setJustSkipped] = useState(false)

  useEffect(() => {
    firstButtonRef.current?.focus()
  }, [])

  const foodRuleLabels: Record<FoodRule, string> = {
    before: 'Minum SEBELUM makan',
    after: 'Minum SESUDAH makan',
    empty: 'Minum KOSONG (tanpa makanan)',
  }

  const handleConfirm = () => {
    onConfirm(Date.now())
  }

  const handleSkip = () => {
    setJustSkipped(true)
    onSkip('user-skip')
  }

  const actionLabel = isConfirmed
    ? 'Sudah dikonfirmasi hari ini'
    : justSkipped
      ? 'Telah dilewati hari ini'
      : null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengingat minum obat"
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface p-4"
    >
      <div className="grid w-full max-w-3xl grid-cols-1 gap-6 md:grid-cols-[30%_70%]">
        {/* Left: icon + food rule alert */}
        <div className="flex flex-col items-center gap-4">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-card bg-primary text-5xl text-white"
            aria-hidden="true"
          >
            {imagePlaceholder ?? '💊'}
          </div>
          <p className="text-center text-xl font-bold text-muted-foreground">
            {foodRuleLabels[foodRule]}
          </p>
        </div>

        {/* Right: name, dosage, buttons */}
        <div className="flex flex-col gap-4">
          <h1 className="text-4xl font-bold uppercase text-surface-foreground">{medicineName}</h1>
          <p className="text-2xl font-semibold text-surface-foreground">{dosage}</p>
          <p className="text-xl text-muted-foreground">Jam: {time}</p>

          {actionLabel ? (
            <p className="text-lg font-semibold text-success">{actionLabel}</p>
          ) : (
            <>
              <button
                ref={firstButtonRef}
                type="button"
                onClick={handleConfirm}
                disabled={isConfirmed}
                className="flex h-20 w-full items-center justify-center rounded-button bg-success text-2xl font-bold text-success-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-success disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sudah Minum
              </button>
              <button
                type="button"
                onClick={handleSkip}
                disabled={isConfirmed}
                className="flex h-20 w-full items-center justify-center rounded-button bg-error text-2xl font-bold text-error-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error disabled:cursor-not-allowed disabled:opacity-50"
              >
                Lewati
              </button>
              <button
                type="button"
                onClick={() => {
                  // Todo: wire to a real snooze callback once the parent
                  // exposes onSnooze. For now the link shows the flow but
                  // performs no action.
                  // onSnooze?.()
                }}
                className="text-lg font-medium text-muted-foreground underline underline-offset-2 hover:text-surface-foreground"
              >
                Snooze 10 menit
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
