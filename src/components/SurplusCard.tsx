import { formatGs } from "@/lib/money";
import { surplusClass, surplusLabel, surplusTone, type SurplusTone } from "@/lib/surplus";

const surfaces: Record<SurplusTone, string> = {
  plenty: "border-emerald-400/30 bg-emerald-950/30",
  tight: "border-orange-300/30 bg-orange-950/25",
  exact: "border-white/10 bg-white/5",
  short: "border-red-400/30 bg-red-950/30",
  unknown: "border-white/10 bg-black/15",
};

export function SurplusCard({
  salary,
  surplus,
  detail,
}: {
  salary: number;
  surplus: number;
  detail: string;
}) {
  const tone = surplusTone(salary, surplus);
  const amount = tone === "unknown" ? "Cargá el salario" : formatGs(Math.abs(surplus));
  const prefix = tone === "short" ? "Faltan " : tone === "unknown" ? "" : "Sobran ";

  return (
    <section className={`rounded-2xl border p-4 ${surfaces[tone]}`}>
      <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">Después de pagar las deudas</p>
      <p className={`mt-2 font-[family-name:var(--font-display)] text-4xl ${surplusClass(tone)}`}>
        {tone === "unknown" ? amount : `${prefix}${amount}`}
      </p>
      <p className={`mt-1 text-sm ${surplusClass(tone)}`}>{surplusLabel(tone)}</p>
      <p className="mt-2 text-sm text-[var(--muted)]">{detail}</p>
    </section>
  );
}
