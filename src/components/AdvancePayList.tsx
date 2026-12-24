"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatGs } from "@/lib/money";
import { isSettledMarker } from "@/lib/debt-balance";
import type { MonthItem } from "@/lib/types";
import type { ProjectedItem } from "@/lib/projection";
import { notices } from "@/lib/notify";

export function AdvancePayList({
  year,
  month,
  nextLabel,
  items,
  projected,
}: {
  year: number;
  month: number;
  nextLabel: string;
  items: MonthItem[];
  projected: ProjectedItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function pay(debtKey: string, amount: number) {
    setBusy(debtKey);
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/payments/advance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ year, month, debtKey, amount }),
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "No se pudo pagar por adelantado");
          }
        },
        {
          loading: "Registrando pago adelantado",
          success: "Pago adelantado registrado",
          error: (err) => (err instanceof Error ? err.message : "No se pudo pagar por adelantado"),
        },
      );
      router.refresh();
    } catch {
      return;
    } finally {
      setBusy(null);
    }
  }

  const rows = items.length
    ? items
        .filter((item) => !isSettledMarker(item))
        .map((item) => ({
          key: item.debt_id || item.name.trim().toLowerCase() || item.id,
          name: item.name,
          amount: Number(item.remaining_amount) || 0,
          paid: Number(item.remaining_amount) <= 0,
        }))
    : projected
        .filter((item) => item.monthlyAmount > 0 || item.totalAmount > 0)
        .map((item) => ({
          key: item.debtKey,
          name: item.name,
          amount: item.monthlyAmount,
          paid: false,
        }));

  return (
    <section className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
      <h2 className="font-[family-name:var(--font-display)] text-xl">Pagar {nextLabel} por adelantado</h2>
      <p className="text-sm text-[var(--muted)]">
        Desde este mes podés pagar deudas y suscripciones del mes siguiente antes de que empiece.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No hay deudas proyectadas para el mes siguiente.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.key} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 text-sm">
              <span>{row.name}</span>
              <span className="flex items-center gap-2">
                <span>{row.paid ? "Pagado" : formatGs(row.amount)}</span>
                <button
                  type="button"
                  disabled={row.paid || busy === row.key || row.amount <= 0}
                  onClick={() => pay(row.key, row.amount)}
                  className="rounded-md bg-[var(--chip)] px-3 py-1.5 disabled:opacity-40"
                >
                  {busy === row.key ? "…" : "Pagar adelantado"}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
