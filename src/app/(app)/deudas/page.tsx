import { AddDebtForm } from "@/components/AddDebtForm";
import { AdvancePayList } from "@/components/AdvancePayList";
import { DebtsOutlook } from "@/components/DebtsOutlook";
import { DebtsTable } from "@/components/DebtsTable";
import { MonthSelector } from "@/components/MonthSelector";
import { EarningsPanel } from "@/components/EarningsPanel";
import { SalaryForm } from "@/components/SalaryForm";
import { getStore } from "@/lib/store";
import { formatGs, monthLabel } from "@/lib/money";
import { monthCommitmentTotal, monthPaidTotal } from "@/lib/month-totals";
import { nextYearMonth } from "@/lib/projection";
import { debtsMonth, readSelectedMonth } from "@/lib/selected-month";

export default async function DeudasPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>;
}) {
  const selected = debtsMonth(await readSelectedMonth(searchParams));
  const year = selected.year;
  const month = selected.month;
  const store = getStore();
  await store.ensureMonthVisible(year, month);

  const { month: m, items, earnings } = await store.getMonthDetail(year, month);
  const next = nextYearMonth(year, month);
  const nextDetail = await store.getMonthDetail(next.year, next.month);
  const projectionData = await store.getProjection({ year, month }, { preview: true });
  const sorted = [...items].sort((a, b) => {
    const da = a.due_date || "9999";
    const db = b.due_date || "9999";
    return da.localeCompare(db);
  });

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Deudas del mes</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">{monthLabel(year, month)}</h1>
        <MonthSelector year={year} month={month} basePath="/deudas" />
        <p className="text-[var(--muted)]">
          Salario, deudas y suscripciones de {monthLabel(year, month)}. Pendiente:{" "}
          <span className="text-[var(--warn)]">{formatGs(m?.still_to_pay ?? 0)}</span>
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
            <p className="text-xs text-[var(--muted)]">Suscripciones y cuotas</p>
            <p className="text-lg">{formatGs(monthCommitmentTotal(sorted))}</p>
          </div>
          <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
            <p className="text-xs text-[var(--muted)]">Pagado</p>
            <p className="text-lg text-[var(--ok)]">{formatGs(monthPaidTotal(sorted))}</p>
          </div>
          <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
            <p className="text-xs text-[var(--muted)]">A pagar</p>
            <p className="text-lg">{formatGs(m?.still_to_pay ?? 0)}</p>
          </div>
        </div>
      </section>

      <SalaryForm key={`${year}-${month}`} year={year} month={month} salary={m?.salary ?? 0} />
      <EarningsPanel
        key={`ganancias-${year}-${month}`}
        year={year}
        month={month}
        salary={Number(m?.salary ?? 0)}
        earnings={earnings ?? []}
      />
      <DebtsOutlook
        year={year}
        month={month}
        salary={Number(m?.salary ?? 0)}
        items={sorted}
        projection={projectionData.projection}
        nextSalary={Number(nextDetail.month?.salary ?? 0)}
      />
      <DebtsTable items={sorted} />
      <AddDebtForm year={year} month={month} />
      <AdvancePayList
        year={year}
        month={month}
        nextLabel={monthLabel(next.year, next.month)}
        items={nextDetail.items}
        projected={projectionData.projection.items}
      />
    </div>
  );
}
