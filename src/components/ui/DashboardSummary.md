# DashboardSummary Design Spec

## 1. Component overview

`DashboardSummary` is a 7-day statistics card showing on-time percentage, total
missed count, and the most missed medicine. Source:
`src/components/ui/DashboardSummary.tsx`. Tokens from `tailwind.config.js` +
CSS variables in `src/app/globals.css`.

### Props

| Prop                 | Type         | Default     | Meaning                                       |
| -------------------- | ------------ | ----------- | --------------------------------------------- |
| `percentageOnTime`   | `number`     | —           | 0–100. Rounded with `Math.round` for display. |
| `totalMissed`        | `number`     | —           | Total missed doses over 7 days.               |
| `mostMissedMedicine` | `string`     | —           | Name of the most frequently missed medicine.  |
| `onRefresh`          | `() => void` | `undefined` | Optional refresh handler.                     |

---

## 2. Stats layout

Three equal columns on `md+`, stacked on mobile:

```
┌───────────────┐ ┌───────────────┐ ┌───────────────┐
│ Kepatuhan 7h  │ │ Total terlewat│ │ Paling sering │
│ 87%           │ │ 5             │ │ Amlodipine    │
│ Tepat waktu   │ │ Dalam 7 hari  │ │ Obat          │
└───────────────┘ └───────────────┘ └───────────────┘
```

- Outer: `grid grid-cols-1 gap-4 md:grid-cols-3`.
- Each tile: `rounded-card border bg-surface p-5 shadow-sm`.
- Each tile: label (`text-sm font-medium text-muted-foreground`), value
  (`mt-2`), sub-label (`mt-1 text-sm text-muted-foreground`).

---

## 3. Typography

| Element            | Class                          | Token                                 |
| ------------------ | ------------------------------ | ------------------------------------- |
| Stat label         | `text-sm font-medium`          | `--font-size-sm`                      |
| Percentage value   | `text-xl font-bold`            | `--font-size-xl` (24px / 28px lansia) |
| Missed count value | `text-xl font-bold text-error` | `--font-size-xl`                      |
| Most-missed name   | `text-lg font-semibold`        | `--font-size-lg`                      |
| Sub-label          | `text-sm`                      | `--font-size-sm`                      |

The percentage is the largest emphasis (`text-xl`, the design system's biggest
token) — larger than the medicine name by one weight step and uses
`text-surface-foreground` for max contrast.

---

## 4. Percentage format

- Input is a number 0–100.
- Display = `${Math.round(percentageOnTime)}%` — integer, no decimals.
- Examples: `87.4 → "87%"`, `100 → "100%"`, `0 → "0%"`.
- No `%` duplication: the `%` is appended once, next to the number.

```
percentage = Math.round(percentageOnTime)
value = `${percentage}%`
```

---

## 5. Most missed medicine format

- Display the medicine name verbatim (`text-lg font-semibold`).
- Sub-label `Paling sering terlewat` / `Obat` frames the value.
- When the caller has no data, pass a placeholder string such as `"Tidak ada"`
  or `"—"`; the component renders whatever string is given (keeps component
  dumb, no null-handling branches).

---

## 6. Spacing

- Gap between tiles `gap-4`.
- Tile padding `p-5`.
- Vertical rhythm inside tile: label → `mt-2` value → `mt-1` sub-label.
- Optional refresh row: `mt-4`, `flex justify-end`.

---

## 7. mode-lansia

No branching — variables swap under `.mode-lansia`:

| Token            | Default | `.mode-lansia` |
| ---------------- | ------- | -------------- |
| `--font-size-xl` | 24px    | 28px           |
| `--font-size-lg` | 18px    | 22px           |
| `--font-size-sm` | 14px    | 18px           |
| `--color-error`  | #dc2626 | #000000        |

Numbers stay legible and high-contrast in both modes.

---

## 8. Accessibility

- Each tile is plain text; no interactive elements except the optional refresh.
- Values are read in DOM order: label → value → sub-label.
- Refresh button uses the shared button geometry (`min-h-button` ≥ 44px /
  64px lansia) and a visible focus ring.
