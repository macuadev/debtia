export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn" | "ok" | "accent" | "short" | "exact";
}) {
  const tones = {
    default: "from-[#1b2a24] to-[#243830]",
    warn: "from-[#3a2418] to-[#4a2f1c]",
    ok: "from-[#1a2f28] to-[#1f3d32]",
    accent: "from-[#16352f] to-[#1d4a40]",
    short: "from-[#3a1818] to-[#4a1f1f]",
    exact: "from-[#1b2a24] to-[#243830]",
  };
  const valueTone = {
    default: "text-[var(--ink)]",
    warn: "text-[var(--warn)]",
    ok: "text-[var(--ok)]",
    accent: "text-[var(--ink)]",
    short: "text-red-300",
    exact: "text-[var(--ink)]",
  };
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${tones[tone]} p-4 shadow-lg shadow-black/20 ring-1 ring-white/5`}>
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted)]">{label}</p>
      <p className={`mt-2 font-[family-name:var(--font-display)] text-2xl sm:text-3xl ${valueTone[tone]}`}>
        {value}
      </p>
      {hint ? <p className="mt-1 text-sm text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}
