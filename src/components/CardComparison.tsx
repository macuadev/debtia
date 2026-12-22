"use client";

import { useMemo, useState } from "react";
import { formatGs, monthLabel } from "@/lib/money";
import {
  buildCardComparisons,
  type CardGoalPoint,
  type CardSpendPoint,
} from "@/lib/card-comparison";

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function amountLabel(value: number | null): string {
  return value == null ? "Sin dato" : formatGs(value);
}

export function CardComparison({
  spends,
  goals,
  defaultMonth,
  defaultGoalYear,
}: {
  spends: CardSpendPoint[];
  goals: CardGoalPoint[];
  defaultMonth: number;
  defaultGoalYear: number;
}) {
  const years = useMemo(() => {
    const set = new Set<number>();
    const lastYear = Math.max(defaultGoalYear, 2027, ...spends.map((spend) => spend.year), ...goals.map((goal) => goal.year));
    for (let year = 2023; year <= lastYear; year++) set.add(year);
    return [...set].sort((a, b) => a - b);
  }, [spends, goals, defaultGoalYear]);

  const [month, setMonth] = useState(defaultMonth);
  const [previousYear, setPreviousYear] = useState(defaultGoalYear - 2);
  const [currentYear, setCurrentYear] = useState(defaultGoalYear - 1);
  const [goalYear, setGoalYear] = useState(defaultGoalYear);

  const rows = useMemo(
    () =>
      buildCardComparisons({
        spends,
        goals,
        month,
        previousYear,
        currentYear,
        goalYear,
      }),
    [spends, goals, month, previousYear, currentYear, goalYear],
  );

  return (
    <section className="space-y-4 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl">Comparación de tarjetas</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Total y promedio de cada año con los meses que tienen dato, y el mismo mes del año anterior,
          del año actual y la meta del año siguiente.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm text-[var(--muted)]">
          Mes comparado
          <select
            className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={month}
            onChange={(event) => setMonth(Number(event.target.value))}
          >
            {MONTHS.map((label, index) => (
              <option key={label} value={index + 1}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <YearSelect label="Año anterior" value={previousYear} years={years} onChange={setPreviousYear} />
        <YearSelect label="Año actual" value={currentYear} years={years} onChange={setCurrentYear} />
        <YearSelect label="Año de la meta" value={goalYear} years={years} onChange={setGoalYear} />
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Todavía no hay gastos de tarjetas para comparar.</p>
      ) : (
        rows.map((card) => (
          <article key={card.key} className="space-y-3 rounded-xl bg-black/15 p-3">
            <h3 className="font-medium">{card.name}</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <CompareStat
                label={`${monthLabel(card.previousYear, month)}`}
                value={amountLabel(card.previousAmount)}
              />
              <CompareStat
                label={`${monthLabel(card.currentYear, month)}`}
                value={amountLabel(card.currentAmount)}
              />
              <CompareStat
                label={`Meta ${monthLabel(card.goalYear, month)}`}
                value={card.goal == null ? "Sin meta" : formatGs(card.goal)}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[var(--muted)]">
                  <tr>
                    <th className="px-2 py-2 font-medium">Año</th>
                    <th className="px-2 py-2 font-medium">Total</th>
                    <th className="px-2 py-2 font-medium">Promedio</th>
                    <th className="px-2 py-2 font-medium">Meses con dato</th>
                    <th className="px-2 py-2 font-medium">{MONTHS[month - 1]}</th>
                  </tr>
                </thead>
                <tbody>
                  {card.years.map((year) => (
                    <tr key={year.year} className="border-t border-white/5">
                      <td className="px-2 py-2">{year.year}</td>
                      <td className="px-2 py-2">{year.monthsWithData ? formatGs(year.total) : "Sin dato"}</td>
                      <td className="px-2 py-2">{year.monthsWithData ? formatGs(year.average) : "Sin dato"}</td>
                      <td className="px-2 py-2">{year.monthsWithData || "—"}</td>
                      <td className="px-2 py-2">{amountLabel(year.monthAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))
      )}
    </section>
  );
}

function YearSelect({
  label,
  value,
  years,
  onChange,
}: {
  label: string;
  value: number;
  years: number[];
  onChange: (year: number) => void;
}) {
  return (
    <label className="text-sm text-[var(--muted)]">
      {label}
      <select
        className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );
}

function CompareStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[var(--panel)] p-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className="text-lg">{value}</p>
    </div>
  );
}
