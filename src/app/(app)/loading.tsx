export default function AppLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Cargando">
      <div className="flex items-center gap-3 text-sm text-[var(--muted)]">
        <span className="ui-loader" aria-hidden="true" />
        Cargando
      </div>
      <section className="space-y-3">
        <div className="h-3 w-20 rounded bg-[var(--chip)]" />
        <div className="h-10 w-56 max-w-full rounded-lg bg-[var(--chip)]" />
        <div className="h-4 w-full max-w-md rounded bg-[var(--chip)]" />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-[var(--panel)]/80 ring-1 ring-white/10" />
        ))}
      </section>

      <section className="space-y-3">
        <div className="h-6 w-40 rounded bg-[var(--chip)]" />
        <div className="h-64 rounded-2xl bg-[var(--panel)]/80 ring-1 ring-white/10" />
      </section>
    </div>
  );
}
