import { useState } from 'react'
import type { ChangeEvent } from 'react'

export type InputProps = {
  id?: string
  label: string
  type?: string
  value?: string
  onChange?: (value: string) => void
  error?: string
  helperText?: string
}

export function Input({
  id,
  label,
  type = 'text',
  value,
  onChange,
  error,
  helperText,
}: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-')
  const [internalValue, setInternalValue] = useState(value ?? '')
  const isControlled = value !== undefined

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value
    if (!isControlled) {
      setInternalValue(next)
    }
    onChange?.(next)
  }

  const input = (
    <input
      id={inputId}
      type={type}
      value={isControlled ? value : internalValue}
      onChange={handleChange}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
      className={`min-h-input w-full rounded-input border bg-surface px-4 py-3 text-base text-surface-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        error ? 'border-error' : 'border-border'
      }`}
    />
  )

  return (
    <div className="w-full">
      <label htmlFor={inputId} className="mb-2 block text-base font-medium text-surface-foreground">
        {label}
      </label>
      {input}
      {error ? (
        <p id={`${inputId}-error`} className="mt-2 text-sm text-error">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${inputId}-helper`} className="mt-2 text-sm text-muted-foreground">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}
