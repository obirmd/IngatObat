# EscalationList Design Spec

## 1. Component overview

`EscalationList` lists escalated (unresolved) medication reminders with the
reason they were missed and how long ago. Source:
`src/components/ui/EscalationList.tsx`. Reuses `BadgeStatus` for the reason pill
and `Button` for the acknowledge action. Tokens from `tailwind.config.js` + CSS
variables in `src/app/globals.css`.

### Props

| Prop            | Type                                 | Default     | Meaning                                            |
| --------------- | ------------------------------------ | ----------- | -------------------------------------------------- |
| `escalations`   | `EscalationItem[]`                   | —           | Escalated items, newest first.                     |
| `error`         | `string`                             | `undefined` | When set, renders the error state.                 |
| `onAcknowledge` | `(reason: EscalationReason) => void` | `undefined` | Shown as a "Setujui" button per row when provided. |
| `onRetry`       | `() => void`                         | `undefined` | Retry handler for the error state.                 |

`EscalationItem`:

| Field          | Type                               | Meaning                                       |
| -------------- | ---------------------------------- | --------------------------------------------- |
| `medicineName` | `string`                           | Medicine that was missed.                     |
| `timeMissed`   | `string`                           | Scheduled time that was missed, e.g. "20:00". |
| `reason`       | `'lupa' \| 'mual' \| 'obat habis'` | Escalation reason.                            |
| `timeAgo`      | `string`                           | Relative time, e.g. "2 jam lalu".             |

---

## 2. List item layout

```
┌────────────────────────────────────────────────────────────┐
│ flex items-start gap-3   (rounded-card border bg-surface    │
│                            p-4 shadow-sm)                    │
│ ┌──48×48──┐  medicineName (text-sm font-medium)   [Reason]  │
│ │  ❓/🤢/💊│  Waktu terlewat: 20:00  (text-sm muted)         │
│ └─────────┘  2 jam lalu            (text-xs muted)          │
│                                         [ Setujui ]         │
└────────────────────────────────────────────────────────────┘
```

- List container: `space-y-2`; outer wrapper `space-y-3`.
- Row: `flex items-start gap-3`, card shell `rounded-card border bg-surface
p-4 shadow-sm`.
- Icon block: `h-12 w-12 rounded-input bg-muted`, `aria-hidden="true"`; glyph
  depends on reason: `lupa → ❓`, `mual → 🤢`, `obat habis → 💊`.
- Header row: `flex flex-wrap items-start justify-between gap-2` — name left,
  reason badge right.

---

## 3. Typography

| Element       | Class                 | Token                                                  |
| ------------- | --------------------- | ------------------------------------------------------ |
| Medicine name | `text-sm font-medium` | `--font-size-sm`                                       |
| Time missed   | `text-sm`             | `--font-size-sm`                                       |
| Time ago      | `text-xs`             | Tailwind `text-xs` (relative-time hint, de-emphasized) |
| Reason badge  | `text-sm font-medium` | from `BadgeStatus`                                     |
| Row action    | `text-sm`             | `Button` override                                      |

---

## 4. Reason badge

Reason → `BadgeStatus` status → token pair:

| Reason       | Badge label | Status used       | Classes                              | Token                   |
| ------------ | ----------- | ----------------- | ------------------------------------ | ----------------------- |
| `lupa`       | Lupa        | `terlewat`        | `bg-error text-error-foreground`     | red (lansia: black)     |
| `mual`       | Mual        | `menunggu`        | `bg-primary text-primary-foreground` | primary (lansia: black) |
| `obat habis` | Obat habis  | `dibatasi-lewati` | `bg-snooze text-snooze-foreground`   | amber (lansia: black)   |

The human label is passed via `children` so Indonesian casing is controlled by
`REASON_LABEL`; color still comes from `BadgeStatus`. Pill geometry:
`rounded-badge px-3 py-1`.

---

## 5. Empty state (no escalations)

When `escalations.length === 0` and no `error`:

```tsx
<div className="rounded-card border bg-surface p-5 text-center shadow-sm">
  <p className="text-base text-muted-foreground">Tidak ada notifikasi escalasi</p>
</div>
```

Centered muted text in the standard card shell.

---

## 6. Error state (failed to load)

When `error` is set:

```tsx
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
```

Error text uses `text-error`; retry reuses the shared `Button`.

---

## 7. mode-lansia

No branching — `.mode-lansia` swaps variables:

| Token                              | Default | `.mode-lansia` |
| ---------------------------------- | ------- | -------------- |
| `--font-size-sm`                   | 14px    | 18px           |
| `--font-size-base`                 | 16px    | 20px           |
| `--button-min-height`              | 44px    | 64px           |
| `--color-error` / primary / snooze | colored | `#000000`      |

Row padding, icon size, and hit targets stay ≥ 44px; the acknowledge button
inherits the 64px minimum in lansia mode.

---

## 8. Accessibility

- Icon block `aria-hidden="true"` (decorative; reason is in the badge text).
- Reason conveyed by label text, not color alone.
- Acknowledge/retry controls are real `<button>`s with visible focus rings
  (`focus-visible:outline-primary` from `globals.css`).
- Relative time (`timeAgo`) is supplementary text after the absolute time.
