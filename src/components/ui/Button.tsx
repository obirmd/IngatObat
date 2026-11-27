import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'> & {
  variant?: 'primary' | 'success' | 'error' | 'snooze'
  onClick?: () => void
  children: ReactNode
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  success: 'bg-success text-success-foreground hover:opacity-90',
  error: 'bg-error text-error-foreground hover:opacity-90',
  snooze: 'bg-snooze text-snooze-foreground hover:opacity-90',
}

export function Button({
  variant = 'primary',
  type = 'button',
  disabled = false,
  onClick,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-button inline-flex items-center justify-center rounded-button px-6 py-3 text-base font-semibold transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
        VARIANT_CLASSES[variant]
      } ${className ?? ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}
