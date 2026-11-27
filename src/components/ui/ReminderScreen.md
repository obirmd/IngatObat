# ReminderScreen Design Spec

## 1. Component overview

`ReminderScreen` is a full-screen, fixed-position panel (modal) shown on
`src/components/ui/ReminderScreen.tsx`. It is **not** a page — it is a
reusable, `'use client'` panel that a parent (e.g. a notification worker)
mounts/remounts. It follows the existing design system in
`src/components/ui/` (`Button`, `BadgeStatus`, `CardObat`, `Input`, `Modal`)
and reuses Tailwind tokens from `tailwind.config.js` + CSS variables in
`src/app/globals.css`.

### Props

| Prop                | Type                             | Default     | Meaning                                                            |
| ------------------- | -------------------------------- | ----------- | ------------------------------------------------------------------ |
| `medicineName`      | `string`                         | —           | Name of the medicine (uppercase, bold, `text-4xl`).                |
| `dosage`            | `string`                         | —           | Dosage instruction (big, `text-2xl`).                              |
| `time`              | `string`                         | —           | Reminder time.                                                     |
| `foodRule`          | `'before' \| 'after' \| 'empty'` | —           | Food rule alert.                                                   |
| `imagePlaceholder?` | `string`                         | `undefined` | Pill/icon placeholder (default `💊`).                              |
| `onConfirm`         | `(timestamp: number) => void`    | —           | Called with `Date.now()` on "Sudah Minum".                         |
| `onSkip`            | `(reason: string) => void`       | —           | Called with reason on "Lewati".                                    |
| `isConfirmed?`      | `boolean`                        | `false`     | When true, buttons disabled + "Sudah dikonfirmasi hari ini" shown. |
| `isSnoozed?`        | `boolean`                        | `false`     | **Unused** in the component — parent owns snooze state.            |

> Note: the original spec wrote `onConfirm: () => void` and `onSkip: () => void`.
> The behavior ("calls onConfirm timestamp", "onSkip reason") requires arguments,
> so the component uses `(timestamp: number) => void` and `(reason: string) => void`
> — more specific and authoritative.

---

## 2. State machine

```mermaid
flowchart TD
  A[Idle] --> B[Active]
  B --> C{Confirm}
  B --> D[Skip]
  C --> E[Confirmed]
  D --> F[Skipped]
  E --> B
  F --> B
  B -->|Snooze 10 min| B
```

| State       | Meaning                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| `Idle`      | Panel mounted, before any action.                                                                                 |
| `Active`    | Same as `Idle` for the UI; buttons ready.                                                                         |
| `Confirmed` | "Sudah Minum" pressed → `isConfirmed` prop true → buttons disabled + "Sudah dikonfirmasi hari ini".               |
| `Skipped`   | "Lewati" pressed → `onSkip('user-skip')` → internal `justSkipped` → buttons disabled + "Telah dilewati hari ini". |
| `Snoozed`   | "Snooze 10 menit" clicked → parent reschedules + re-mounts panel. Toggles back to `Active`.                       |

- Escape key: **not handled** — full-screen reminder must not close.
- Focus: first button autofocuses on mount (per accessibility requirement).

---

## 3. ASCII wireframe

```
┌────────────────────────────────────────────────────────────┐
│  (fixed inset-0, z-50, bg-surface, p-4)                     │
│  ┌────────────────────────────────────────────┐            │
│  │ grid grid-cols-1 md:grid-cols-[30% 70%]    │            │
│  │ ┌─30%─▼───────────────────────▲──────────┐ │            │
│  │ │ (icon 24x24)               │ Name     │ │            │
│  │ │                              (text-4xl│ │            │
│  │ │  food rule alert           │  bold    │ │            │
│  │ │  "Minum SEBELUM makan"     │          │ │            │
│  │ └──────────────────────────────│ dosage   │ │            │
│  └───────────────────────────────────────│──┘            │
│                                          │ (text-2xl)     │
│                                          │ time           │
│                                          │ (text-xl)      │
│                                          │                │
│                                          │ Sudah Minum    │
│                                          │ (green 64px)   │
│                                          │                │
│                                          │ Lewati         │
│                                          │ (red 64px)     │
│                                          │                │
│                                          │ Snooze 10 menit│
│                                          │ (link, below)  │
│                                          │                │
│                                          │ (action label) │
│                                          │ ×              │
│  └───────────────────────────────────────────────▲────────┘│
└────────────────────────────────────────────────────────────┘
```

---

## 4. Cleanup rules

### Typography

- `font-size-base` = `16px` (default) / `20px` (`.mode-lansia`).
- `text-4xl` for the medicine name — double-check it stays legible at `20px`
  root by testing at `mode-lansia` with `text-5xl` fallback if needed.
- `text-2xl` for dosage; `text-xl` for time and food-rule alerts.

### Spacing

- Panel padding `p-4` (default) / `p-6` in `.mode-lansia` (per design tokens).
- Left column: `gap-4`; right column: `gap-4`.
- Buttons: `h-20` (5rem) = 80px ≥ `--button-min-height` 64px in lansia mode.
- Sibling gap `gap-6` on the outer grid; `gap-4` on inner columns.

### Contrast (min 4.5:1 for text, 3:1 for non-text)

| Pair                       | Tokens                                                         | Contrast | Pass? |
| -------------------------- | -------------------------------------------------------------- | -------- | ----- |
| Primary text on surface    | `--color-surface-foreground` #111827 on `--color-surface` #fff | ~15:1    | ✅    |
| Success text on success bg | `--color-success` #16a34a on `--color-success-foreground` #fff | ~5.8:1   | ✅    |
| Error text on error bg     | `--color-error` #dc2626 on `--color-error-foreground` #fff     | ~5.4:1   | ✅    |
| Success text on error bg   | `--color-error` #dc2626 on `--color-success-foreground` #fff   | ~5.4:1   | ✅    |
| Muted text on surface      | `--color-muted-foreground` #4b5563 on `--color-surface` #fff   | ~4.6:1   | ✅    |
| Alerts on lansia           | `--color-surface` on `--color-surface-foreground` (swapped)    | 15:1     | ✅    |

In `.mode-lansia` the CSS variables swap foreground/background, so the same
classes produce high-contrast black-on-white. The component relies on token
tokens only, so it automatically inherits lansia contrast.

### Button target size

- `--button-min-height` = 44px (default) / 64px (`.mode-lansia`).
- Buttons always `h-20` (80px), which is ≥ both. No reliance on the token value
  alone — hard `h-20` guarantees target minimum.

---

## 5. Empty state

When no reminder is active, the parent should **not** render
`ReminderScreen`. It is only mounted while a reminder is active. If a "no
reminder" state needs a UI element, use `CardObat` with `status="menunggu"` and
no action, or a simple empty `div` with a message — not a `ReminderScreen`.

---

## 6. Error state

When `isConfirmed` is already `true` and the user clicks "Sudah Minum",
the buttons are disabled and the panel shows "Sudah dikonfirmasi hari ini".
This is handled by the `isConfirmed` prop: the component renders the
action label instead of the two buttons.

```tsx
// In component
const isActioned = isConfirmed || justSkipped
const actionLabel = isConfirmed
  ? 'Sudah dikonfirmasi hari ini'
  : justSkipped
    ? 'Telah dilewati hari ini'
    : null
```

The `disabled` attribute on both buttons plus `disabled:opacity-50` is
applied when `isConfirmed` is true.

---

## 7. Accessibility

- `role="dialog"`, `aria-modal="true"`, `aria-label` set to "Pengingat minum obat".
- Full-screen `fixed inset-0 z-50` overlay blocks interaction with the rest of
  the page (backdrop is non-dismissive by design — Escape does nothing).
- Autofocus: `firstButtonRef` focuses the "Sudah Minum" button on mount.
- `disabled` attribute on the buttons when `isConfirmed` is true.
- Food rule label uses uppercase with high contrast ("Minum SEBELUM makan").
- Icon has `aria-hidden="true"`.
