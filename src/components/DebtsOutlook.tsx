import { SurplusCard } from "@/components/SurplusCard";
import { formatGs, monthLabel } from "@/lib/money";
import { loanPayoff } from "@/lib/loan-payoff";
import { monthObligations, surplusAfterDebts } from "@/lib/surplus";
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
  const obligations = monthObligations(items);
  const toPay = items.reduce((sum, item) => sum + Math.max(0, Number(item.remaining_amount) || 0), 0);
  const surplus = surplusAfterDebts(salary, obligations);
  const nextSurplus = surplusAfterDebts(nextSalary, projection.toAllocate);
  const loans = items
    .map((item) => ({ item, payoff: loanPayoff(item, year, month) }))
    .filter((row) => row.payoff);

  return (
    <section className="space-y-3">
      <SurplusCard
        salary={salary}
        surplus={surplus}
        detail={`Salario ${formatGs(salary)} menos las deudas de ${monthLabel(year, month)}, que suman ${formatGs(obligations)}.`}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Mini label={`Salario ${monthLabel(year, month)}`} value={salary > 0 ? formatGs(salary) : "Sin cargar"} />
        <Mini label="Falta pagar este mes" value={formatGs(toPay)} />
        <Mini
          label={`Proyección ${monthLabel(projection.targetYear, projection.targetMonth)}`}
          value={formatGs(projection.toAllocate)}
        />
      </div>
      {nextSalary > 0 ? (
        <SurplusCard
          salary={nextSalary}
          surplus={nextSurplus}
          detail={`Con el salario de ${monthLabel(projection.targetYear, projection.targetMonth)} y la proyección de ese mes.`}
        />
      ) : (
        <p className="text-sm text-[var(--muted)]">
          Todavía no hay salario cargado para {monthLabel(projection.targetYear, projection.targetMonth)}.
        </p>
      )}
      {loans.length ? (
        <ul className="space-y-2 rounded-2xl bg-[var(--panel)]/80 p-4 text-sm ring-1 ring-white/10">
          {loans.map(({ item, payoff }) => (
            <li key={item.id} className="flex flex-wrap justify-between gap-2">
              <span>{item.name}</span>
              <span className="text-[var(--muted)]">
                {payoff?.paymentsLeft
                  ? `Termina de pagar el ${payoff.label} · ${payoff.paymentsLeft} cuotas`
                  : payoff?.label}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--panel)]/80 p-3 ring-1 ring-white/10">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="text-lg text-[var(--ink)]">{value}</p>
    </div>
  );
}
