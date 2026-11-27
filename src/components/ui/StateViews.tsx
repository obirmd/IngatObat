type StateAction = { label: string; onClick: () => void }

export function LoadingState({ label = 'Memuat data…' }: { label?: string }) {
  return <div className="state-panel state-panel--loading" role="status" aria-live="polite"><span className="state-spinner" aria-hidden="true" /><span>{label}</span></div>
}

export function ErrorState({ title = 'Data belum dapat dimuat', description = 'Periksa koneksi lalu coba lagi.', action }: { title?: string; description?: string; action?: StateAction }) {
  return <section className="state-panel state-panel--error" role="alert"><span className="state-kicker">TERJADI GANGGUAN</span><h2>{title}</h2><p>{description}</p>{action && <button className="state-action" type="button" onClick={action.onClick}>{action.label}</button>}</section>
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: StateAction }) {
  return <section className="state-panel state-panel--empty"><span className="state-empty-mark" aria-hidden="true">—</span><h2>{title}</h2><p>{description}</p>{action && <button className="state-action state-action--secondary" type="button" onClick={action.onClick}>{action.label}</button>}</section>
}
