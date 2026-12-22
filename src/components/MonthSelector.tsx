"use client";

import { useRouter } from "next/navigation";
import { monthLabel } from "@/lib/money";
import { formatViewMonth, monthChoices, VIEW_MONTH_COOKIE } from "@/lib/month-selection";

export function MonthSelector({
  year,
  month,
  basePath,
}: {
  year: number;
  month: number;
  basePath: "/deudas" | "/proyeccion";
}) {
  const router = useRouter();
  const choices = monthChoices(2023, Math.max(new Date().getFullYear() + 1, 2027));
  const value = formatViewMonth({ year, month });

  function onChange(next: string) {
    const [nextYear, nextMonth] = next.split("-");
    document.cookie = `${VIEW_MONTH_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    router.push(`${basePath}?y=${nextYear}&m=${Number(nextMonth)}`);
    router.refresh();
  }

  return (
    <label className="block text-sm text-[var(--muted)]">
      Mes
      <select
        className="mt-1 block w-full max-w-xs rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {choices.map((choice) => {
          const option = formatViewMonth(choice);
          return (
            <option key={option} value={option}>
              {monthLabel(choice.year, choice.month)}
            </option>
          );
        })}
      </select>
    </label>
  );
}
