import { HistoryMonthLinks } from "@/components/HistoryMonthLinks";
import { ClearHistoryButton } from "@/components/ClearHistoryButton";
import { ExcelImportButton } from "@/components/ExcelImportButton";
import { BankIcon } from "@/lib/bank-icons";
import { getStore } from "@/lib/store";
import { isSettledMarker, remainingTotalDebt, settledCongrats } from "@/lib/debt-balance";
import { formatGs } from "@/lib/money";
import { previousYearMonth } from "@/lib/month-selection";

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>;
}) {
  const sp = await searchParams;
  const store = getStore();
  const hasParams = Boolean(sp.y && sp.m);

  let months;
  let detail;
  let y: number | undefined;
  let m: number | undefined;

  if (hasParams) {
    y = Number(sp.y);
    m = Number(sp.m);
    const previous = previousYearMonth(y, m);
    await store.ensureNextMonth(previous.year, previous.month);
    [months, detail] = await Promise.all([store.listMonths(), store.getMonthDetail(y, m)]);
  } else {
    months = await store.listMonths();
    y = months[0]?.year;
    m = months[0]?.month;
    if (y && m) {
      const previous = previousYearMonth(y, m);
      await store.ensureNextMonth(previous.year, previous.month);
    }
    detail = y && m ? await store.getMonthDetail(y, m) : { month: null, items: [], earnings: [] };
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl">Historial</h1>
          <p className="mt-2 text-[var(--muted)]">Meses importados desde tu Excel y cierres posteriores.</p>
        </div>
        <ClearHistoryButton disabled={months.length === 0} />
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Importar Excel</h2>
        <ExcelImportButton />
      </section>

      <HistoryMonthLinks months={months} year={y} month={m} />

      {detail.month ? (
        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Salario</p>
              <p className="text-lg">{formatGs(detail.month.salary)}</p>
            </div>
            {(detail.earnings ?? []).length ? (
              <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
                <p className="text-xs text-[var(--muted)]">Ganancias</p>
                <p className="text-lg">{formatGs((detail.earnings ?? []).reduce((sum, row) => sum + Number(row.amount || 0), 0))}</p>
              </div>
            ) : null}
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Gasto</p>
              <p className="text-lg">{formatGs(detail.month.spent)}</p>
            </div>
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">A pagar</p>
              <p className="text-lg">{formatGs(detail.month.still_to_pay)}</p>
            </div>
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Neto</p>
              <p className="text-lg">{formatGs(detail.month.net_total)}</p>
            </div>
          </div>

          {(detail.earnings ?? []).length ? (
            <ul className="space-y-1 text-sm text-[var(--muted)]">
              {(detail.earnings ?? []).map((earning) => (
                <li key={earning.id}>
                  {earning.name}: {formatGs(earning.amount)}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--chip)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-3">Deuda</th>
                  <th className="px-3 py-3">Cuota</th>
                  <th className="px-3 py-3">Pagado</th>
                  <th className="px-3 py-3">Pendiente</th>
                  <th className="px-3 py-3">Deuda total</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => {
                  const settled = isSettledMarker(item);
                  return (
                    <tr
                      key={item.id}
                      className={`border-t border-white/5 ${settled ? "bg-emerald-950/35 text-emerald-200 line-through decoration-emerald-400" : ""}`}
                    >
                      <td className="px-3 py-2">
                        <span className="inline-flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-2">
                            <BankIcon name={item.name} iconUrl={item.icon_url} />
                            {item.name}
                          </span>
                          {settled ? <span className="text-xs no-underline">{settledCongrats(item)}</span> : null}
                        </span>
                      </td>
                      <td className="px-3 py-2">{formatGs(item.monthly_amount)}</td>
                      <td className="px-3 py-2">{formatGs(item.paid_amount)}</td>
                      <td className="px-3 py-2">{formatGs(item.remaining_amount)}</td>
                      <td className="px-3 py-2">{settled ? "Deuda saldada" : formatGs(remainingTotalDebt(item))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="text-[var(--muted)]">Importá el Excel para ver historial.</p>
      )}
    </div>
  );
}
