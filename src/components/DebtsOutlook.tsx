import { formatGs, monthLabel } from "@/lib/money";
import { loanPayoff } from "@/lib/loan-payoff";
import type { MonthItem } from "@/lib/types";
import type { MonthProjection } from "@/lib/projection";

export function DebtsOutlook({
  year,
  month,
  salary,
  items,
  projection,
  nextSalary,
}: {
  year: number;
  month: number;
  salary: number;
  items: MonthItem[];
  projection: MonthProjection;
  nextSalary: number;
}) {
  const toPay = items.reduce((sum, item) => sum + Math.max(0, Number(item.remaining_amount) || 0), 0);
  const leftover = salary - toPay;
  const nextTotal = projection.toAllocate;
  const nextLeftover = nextSalary - nextTotal;
  const loans = items
    .map((item) => ({ item, payoff: loanPayoff(item, year, month) }))
    .filter((row) => row.payoff);

  return (
    <section className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
      <h2 className="font-[family-name:var(--font-display)] text-xl">Proyección y capacidad de pago</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Salario ${monthLabel(year, month)}`} value={salary > 0 ? formatGs(salary) : "Sin cargar"} />
        <Stat label="Falta pagar este mes" value={formatGs(toPay)} />
        <Stat
          label={salary > 0 && leftover >= 0 ? "Alcanza para pagar" : "No alcanza todavía"}
          value={salary > 0 ? formatGs(leftover) : "Cargá el salario"}
          warn={salary <= 0 || leftover < 0}
        />
        <Stat
          label={`Proyección ${monthLabel(projection.targetYear, projection.targetMonth)}`}
          value={formatGs(nextTotal)}
        />
      </div>
      <p className="text-sm text-[var(--muted)]">
        {nextSalary > 0
          ? nextLeftover >= 0
            ? `Con el salario de ${monthLabel(projection.targetYear, projection.targetMonth)} (${formatGs(nextSalary)}) alcanza para la proyección. Quedarían ${formatGs(nextLeftover)}.`
            : `Con el salario cargado de ${monthLabel(projection.targetYear, projection.targetMonth)} faltarían ${formatGs(Math.abs(nextLeftover))} para la proyección.`
          : `Todavía no hay salario cargado para ${monthLabel(projection.targetYear, projection.targetMonth)}. La proyección de ese mes suma ${formatGs(nextTotal)}.`}
      </p>
      {loans.length ? (
        <ul className="space-y-2 text-sm">
          {loans.map(({ item, payoff }) => (
            <li key={item.id} className="flex flex-wrap justify-between gap-2 border-t border-white/5 pt-2">
              <span>{item.name}</span>
              <span className="text-[var(--muted)]">
                {payoff?.paymentsLeft
                  ? `Termina de pagar el ${payoff.label} · ${payoff.paymentsLeft} cuotas`
                  : payoff?.label}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--muted)]">No hay préstamos con plazo en este mes.</p>
      )}
    </section>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-black/15 p-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className={`text-lg ${warn ? "text-[var(--warn)]" : ""}`}>{value}</p>
    </div>
  );
}
