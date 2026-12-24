"use client";

import Link from "next/link";
import { monthLabel } from "@/lib/money";
import { startMonthLoad } from "@/components/MonthLoadOverlay";

export function HistoryMonthLinks({
  months,
  year,
  month,
}: {
  months: Array<{ id: string; year: number; month: number }>;
  year?: number;
  month?: number;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {months.map((entry) => {
        const active = entry.year === year && entry.month === month;
        return (
          <Link
            key={entry.id}
            href={`/historial?y=${entry.year}&m=${entry.month}`}
            onClick={() => {
              if (active) return;
              startMonthLoad({
                year: entry.year,
                month: entry.month,
                label: monthLabel(entry.year, entry.month).replace("-", " ").toLowerCase(),
              });
            }}
            className={`rounded-full px-3 py-1.5 text-sm ${
              active ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--muted)]"
            }`}
          >
            {monthLabel(entry.year, entry.month)}
          </Link>
        );
      })}
    </div>
  );
}
