"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { DEBT_KINDS, maskAmountInput, parseAmount } from "@/lib/money";
import type { DebtKind } from "@/lib/types";
import { notices } from "@/lib/notify";

export function AddDebtForm({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [monthly, setMonthly] = useState("");
  const [total, setTotal] = useState("");
  const [due, setDue] = useState("");
  const [kind, setKind] = useState<DebtKind | "">("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const monthlyAmount = parseAmount(monthly);
    const totalAmount = parseAmount(total || monthly);
    if (!kind) {
      notices.warning("Elegí el tipo");
      return;
    }
    if (!monthlyAmount) {
      notices.warning("Ingresá un monto válido");
      return;
    }
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/month-items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              year,
              month,
              name,
              monthly_amount: monthlyAmount,
              total_amount: totalAmount || monthlyAmount,
              due_date: due || null,
              kind,
              is_subscription: kind === "subscription",
            }),
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "No se pudo guardar");
          }
        },
        {
          loading: "Guardando deuda",
          success: "Deuda agregada",
          error: (err) => (err instanceof Error ? err.message : "No se pudo guardar"),
          description: name,
        },
      );
    } catch {
      return;
    }
    setName("");
    setMonthly("");
    setTotal("");
    setDue("");
    setKind("");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10 sm:grid-cols-2">
      <h3 className="sm:col-span-2 font-[family-name:var(--font-display)] text-lg">Agregar deuda / pago</h3>
      <input
        required
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Nombre (ej. TC ITAU)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        required
        inputMode="numeric"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Monto mensual / a pagar (ej. 1.406.855)"
        value={monthly}
        onChange={(e) => setMonthly(maskAmountInput(e.target.value))}
      />
      <input
        inputMode="numeric"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Monto total (opcional)"
        value={total}
        onChange={(e) => setTotal(maskAmountInput(e.target.value))}
      />
      <input
        type="date"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        value={due}
        onChange={(e) => setDue(e.target.value)}
      />
      <ChoiceSelect
        label="Tipo"
        value={kind}
        placeholder="Elegí el tipo"
        options={DEBT_KINDS.map((option) => ({ value: option.value, label: option.label }))}
        onChange={(value) => setKind(value)}
      />
      <button type="submit" className="ui-btn ui-btn-primary">
        Guardar
      </button>
    </form>
  );
}
