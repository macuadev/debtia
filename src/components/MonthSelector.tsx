"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { monthLabel } from "@/lib/money";
import { formatViewMonth, VIEW_MONTH_COOKIE } from "@/lib/month-selection";
import { nextYearMonth } from "@/lib/projection";
import { previousYearMonth } from "@/lib/month-selection";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const FIRST_YEAR = 2023;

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
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [panelYear, setPanelYear] = useState(year);
  const lastYear = Math.max(new Date().getFullYear() + 1, 2027);
  const years = Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, index) => FIRST_YEAR + index);

  useEffect(() => {
    setPanelYear(year);
  }, [year]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(nextYear: number, nextMonth: number) {
    const value = formatViewMonth({ year: nextYear, month: nextMonth });
    document.cookie = `${VIEW_MONTH_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    setOpen(false);
    router.push(`${basePath}?y=${nextYear}&m=${nextMonth}`);
    router.refresh();
  }

  const previous = previousYearMonth(year, month);
  const next = nextYearMonth(year, month);
  const canGoPrevious = previous.year > FIRST_YEAR || (previous.year === FIRST_YEAR && previous.month >= 1);
  const canGoNext = next.year < lastYear || (next.year === lastYear && next.month <= 12);

  return (
    <div ref={root} className="relative w-full max-w-md">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Mes anterior"
          disabled={!canGoPrevious}
          onClick={() => go(previous.year, previous.month)}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--chip)] text-lg text-[var(--ink)] ring-1 ring-white/10 disabled:opacity-40"
        >
          ‹
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((value) => !value)}
          className="flex h-11 min-w-0 flex-1 items-center justify-between rounded-xl bg-[var(--panel)] px-4 text-left text-[var(--ink)] ring-1 ring-white/10"
        >
          <span className="truncate font-medium">{monthLabel(year, month)}</span>
          <span className="text-xs text-[var(--muted)]">{open ? "Cerrar" : "Cambiar"}</span>
        </button>
        <button
          type="button"
          aria-label="Mes siguiente"
          disabled={!canGoNext}
          onClick={() => go(next.year, next.month)}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--chip)] text-lg text-[var(--ink)] ring-1 ring-white/10 disabled:opacity-40"
        >
          ›
        </button>
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="Elegir mes"
          className="absolute z-30 mt-2 w-full rounded-2xl bg-[var(--panel)] p-3 shadow-xl ring-1 ring-white/10"
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {years.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPanelYear(item)}
                className={`rounded-full px-3 py-1 text-sm ${
                  item === panelYear ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--muted)]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {MONTHS.map((label, index) => {
              const itemMonth = index + 1;
              const active = panelYear === year && itemMonth === month;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => go(panelYear, itemMonth)}
                  className={`rounded-xl px-2 py-2 text-sm ${
                    active ? "bg-[var(--accent)] text-white" : "bg-black/20 text-[var(--ink)] hover:bg-[var(--chip)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
