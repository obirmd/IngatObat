# DashboardToday Design Spec

## 1. Component overview

`DashboardToday` lists today's medicines with a live status badge per card.
Source: `src/components/ui/DashboardToday.tsx`. Reuses `BadgeStatus` for the
status pill and the same card shell as `CardObat` (rounded-card, border,
bg-surface, p-5, shadow-sm). Tokens come from `tailwind.config.js` + CSS
variables in `src/app/globals.css`.

### Props

| Prop        | Type                       | Default     | Meaning                                                |
| ----------- | -------------------------- | ----------- | ------------------------------------------------------ |
| `medicines` | `DashboardTodayMedicine[]` | —           | Today's schedule, ordered by time.                     |
| `error`     | `string`                   | `undefined` | When set, renders the error state instead of the list. |
| `onRetry`   | `() => void`               | `undefined` | Retry handler shown in error state.                    |

`DashboardTodayMedicine`:

| Field       | Type                                                             | Meaning                               |
| ----------- | ---------------------------------------------------------------- | ------------------------------------- |
| `name`      | `string`                                                         | Medicine name (bold, `text-lg`).      |
| `dosage`    | `string`                                                         | e.g. "1 tablet 500mg".                |
| `time`      | `string`                                                         | Scheduled time, e.g. "08:00".         |
| `lastTaken` | `string`                                                         | Last taken time, e.g. "08:05" or "—". |
| `status`    | `'sudah-minum' \| 'menunggu' \| 'terlewat' \| 'dibatasi-lewati'` | Badge status.                         |

---

## 2. Layout

```
┌──────────────────────────────────────────────────────────┐
│ flex flex-col gap-4                                        │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ card: rounded-card border bg-surface p-5 shadow-sm    │ │
│ │ ┌──16×16──┐  name (text-lg font-semibold)   [Badge]   │ │
│ │ │  💊     │  dosage        (text-base muted)           │ │
│ │ └─────────┘  Waktu: 08:00  (text-sm  muted)           │ │
│ │              Terakhir: 08:05 (text-sm muted)          │ │
│ └──────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ (repeated per medicine, gap-4 between cards)          │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

- Grid: `grid grid-cols-1 gap-4` (single column; desktop may extend to
  `md:grid-cols-2` without layout change).
- Card inner: `flex items-start gap-4`; icon block is `min-h-16 w-16`,
  `rounded-input bg-muted`, `aria-hidden="true"`.
- Header row: `flex flex-wrap items-center justify-between gap-2` — name left,
  badge right; wraps on narrow screens.

---

## 3. Typography

| Element           | Class                   | Token                                   |
| ----------------- | ----------------------- | --------------------------------------- |
| Medicine name     | `text-lg font-semibold` | `--font-size-lg` (18px / 22px lansia)   |
| Dosage            | `text-base`             | `--font-size-base` (16px / 20px lansia) |
| Time / last taken | `text-sm`               | `--font-size-sm` (14px / 18px lansia)   |
| Badge label       | `text-sm font-medium`   | from `BadgeStatus`                      |

---

## 4. Spacing

- Cards separated by `gap-4`.
- Card padding `p-5`.
- Icon-to-text gap `gap-4`; icon `w-16`.
- Line spacing within card `mt-1` between stacked text rows.

---

## 5. Badge colors

`BadgeStatus` maps status → token pair (see `BadgeStatus.tsx`):

| Status            | Label       | Classes                              | Token pair                   |
| ----------------- | ----------- | ------------------------------------ | ---------------------------- |
| `sudah-minum`     | Sudah Minum | `bg-success text-success-foreground` | green (lansia: black)        |
| `menunggu`        | Menunggu    | `bg-primary text-primary-foreground` | primary blue (lansia: black) |
| `terlewat`        | Terlewat    | `bg-error text-error-foreground`     | red (lansia: black)          |
| `dibatasi-lewati` | Lewati      | `bg-snooze text-snooze-foreground`   | amber (lansia: black)        |

Pill geometry: `rounded-badge px-3 py-1 text-sm font-medium`.

---

## 6. Empty state (no medicines today)

When `medicines.length === 0` and no `error`:

```tsx
<div className="rounded-card border bg-surface p-5 text-center shadow-sm">
  <p className="text-base text-muted-foreground">Tidak ada obat minum hari ini</p>
</div>
```

Centered, muted text, same card shell so the page height does not jump.

---

## 7. Error state (failed to load)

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

Error text uses `text-error`; retry uses the shared `Button`.

---

## 8. mode-lansia

No component-level branching — `globals.css` swaps CSS variables under
`.mode-lansia`, so font sizes, touch heights, and colors scale automatically:

| Token                                        | Default | `.mode-lansia`             |
| -------------------------------------------- | ------- | -------------------------- |
| `--font-size-base`                           | 16px    | 20px                       |
| `--font-size-lg`                             | 18px    | 22px                       |
| `--font-size-sm`                             | 14px    | 18px                       |
| `--color-success` / error / primary / snooze | colored | `#000000` (black on white) |

Contrast stays ≥ 4.5:1 in both modes because lansia swaps to black-on-white.

---

## 9. Accessibility

- Icon block `aria-hidden="true"` (decorative).
- Status conveyed by text label, not color alone.
- Retry button is a real `<button>` via `Button` with visible focus ring
  (`focus-visible:outline-primary`, from `globals.css`).
