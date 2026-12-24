"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { earningsTotal, monthIncome } from "@/lib/earnings";
import { formatGs, maskAmountInput, parseAmount } from "@/lib/money";
import { notices } from "@/lib/notify";
import type { MonthEarning } from "@/lib/types";

export function EarningsPanel({
  year,
  month,
  salary,
  earnings,
}: {
  year: number;
  month: number;
  salary: number;
  earnings: MonthEarning[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const total = earningsTotal(earnings);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!name.trim() || value <= 0) {
      notices.warning("Completá el concepto y el monto");
      return;
    }
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/earnings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ year, month, name: name.trim(), amount: value }),
          });
          if (!res.ok) throw new Error("No se pudo guardar la ganancia");
        },
        {
          loading: "Guardando ganancia",
          success: "Ganancia agregada",
          error: "No se pudo guardar la ganancia",
        },
      );
      setName("");
      setAmount("");
      router.refresh();
    } catch {
      return;
    }
  }

  async function remove(id: string) {
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/earnings", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
          });
          if (!res.ok) throw new Error("No se pudo borrar la ganancia");
        },
        {
          loading: "Borrando ganancia",
          success: "Ganancia borrada",
          error: "No se pudo borrar la ganancia",
        },
      );
      router.refresh();
    } catch {
      return;
    }
  }

  return (
    <section className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl">Ganancias</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Ingresos extra de este mes, aparte del salario. Podés agregar una venta, una factura u otro cobro.
        </p>
      </div>

      {earnings.length ? (
        <ul className="space-y-2">
          {earnings.map((earning) => (
            <li key={earning.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2">
              <span>{earning.name}</span>
              <span className="flex items-center gap-3">
                <span>{formatGs(earning.amount)}</span>
                <button
                  type="button"
                  onClick={() => void remove(earning.id)}
                  className="text-sm text-[var(--muted)] underline"
                >
                  Quitar
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--muted)]">Todavía no hay ganancias cargadas en este mes.</p>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <label className="text-sm text-[var(--muted)]">
          Concepto
          <input
            className="mt-1 block w-56 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ej. Venta de notebook"
          />
        </label>
        <label className="text-sm text-[var(--muted)]">
          Monto
          <input
            inputMode="numeric"
            className="mt-1 block w-40 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={amount}
            onChange={(e) => setAmount(maskAmountInput(e.target.value))}
            placeholder="ej. 250.000"
          />
        </label>
        <button type="submit" className="ui-btn ui-btn-quiet">
          Agregar ganancia
        </button>
      </form>

      {earnings.length ? (
        <p className="text-sm text-[var(--ink)]">
          Total de ganancias: {formatGs(total)}. Ingreso del mes: {formatGs(monthIncome(salary, earnings))}
          <span className="text-[var(--muted)]"> (salario {formatGs(salary)} más ganancias).</span>
        </p>
      ) : null}
    </section>
  );
}
