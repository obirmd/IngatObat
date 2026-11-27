/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--color-primary)',
        'primary-foreground': 'var(--color-primary-foreground)',
        success: 'var(--color-success)',
        'success-foreground': 'var(--color-success-foreground)',
        error: 'var(--color-error)',
        'error-foreground': 'var(--color-error-foreground)',
        snooze: 'var(--color-snooze)',
        'snooze-foreground': 'var(--color-snooze-foreground)',
        surface: 'var(--color-surface)',
        'surface-foreground': 'var(--color-surface-foreground)',
        muted: 'var(--color-muted)',
        'muted-foreground': 'var(--color-muted-foreground)',
        border: 'var(--color-border)',
        ring: 'var(--color-ring)',
      },
      fontSize: {
        base: ['var(--font-size-base)', { lineHeight: 'var(--line-height-base)' }],
        sm: ['var(--font-size-sm)', { lineHeight: '1.4' }],
        lg: ['var(--font-size-lg)', { lineHeight: '1.4' }],
        xl: ['var(--font-size-xl)', { lineHeight: '1.3' }],
      },
      minHeight: {
        button: 'var(--button-min-height)',
        input: 'var(--input-min-height)',
      },
      borderRadius: {
        card: 'var(--radius-card)',
        button: 'var(--radius-button)',
        input: 'var(--radius-input)',
        badge: 'var(--radius-badge)',
      },
      spacing: {
        touch: 'var(--spacing-touch)',
      },
    },
  },
  plugins: [],
}
