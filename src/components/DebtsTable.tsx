"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MonthItem } from "@/lib/types";
import { BankIcon } from "@/lib/bank-icons";
import { EditDebtModal } from "@/components/EditDebtModal";
import { HoldDeleteDialog } from "@/components/HoldDeleteDialog";
import { isSettledMarker, remainingTotalDebt, settledCongrats } from "@/lib/debt-balance";
import { daysUntilDue, debtKindLabel, formatDate, formatDaysLeft, formatGs } from "@/lib/money";
import { FoodIcon } from "@/components/pet/FoodIcon";
import { feedDebtPet, feedOrigin } from "@/lib/pet";
import { notices } from "@/lib/notify";

export function DebtsTable({ items }: { items: MonthItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<MonthItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MonthItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function deleteDebt(item: MonthItem) {
    setBusy(item.id);
    setDeleteError("");
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/month-items", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: item.id }),
          });
          if (!res.ok) throw new Error("No se pudo eliminar la deuda");
        },
        {
          loading: "Eliminando deuda",
          success: "Deuda eliminada",
          error: "No se pudo eliminar la deuda",
          description: item.name,
        },
      );
    } catch {
      setDeleteError("No se pudo eliminar la deuda");
      return;
    } finally {
      setBusy(null);
    }
    setPendingDelete(null);
    if (editing?.id === item.id) setEditing(null);
    router.refresh();
  }

  async function markFullyPaid(item: MonthItem, button: HTMLElement) {
    const remaining = Math.max(0, Number(item.remaining_amount));
    if (remaining <= 0) return;
    const origin = feedOrigin(button);
    setBusy(item.id);
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ monthItemId: item.id, amount: remaining, note: "Pago completo" }),
          });
          if (!res.ok) throw new Error("No se pudo registrar el pago");
        },
        {
          loading: "Registrando pago",
          success: "Pago registrado",
          error: "No se pudo registrar el pago",
          description: item.name,
        },
      );
    } catch {
      return;
    } finally {
      setBusy(null);
    }
    feedDebtPet({ debtName: item.name, ...origin });
    notices.success("Pago registrado", item.name);
    router.refresh();
  }

  if (!items.length) {
    return <p className="text-sm text-[var(--muted)]">No hay deudas en este mes.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--chip)] text-[var(--muted)]">
            <tr>
              <th className="px-3 py-3 font-medium">Deuda</th>
              <th className="px-3 py-3 font-medium">Tipo</th>
              <th className="px-3 py-3 font-medium">Cuota</th>
              <th className="px-3 py-3 font-medium">Pagado</th>
              <th className="px-3 py-3 font-medium">A pagar</th>
              <th className="px-3 py-3 font-medium">Deuda total</th>
              <th className="px-3 py-3 font-medium">Vence</th>
              <th className="px-3 py-3 font-medium">Días</th>
              <th className="px-3 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const settled = isSettledMarker(item);
              const unpaid = !settled && Number(item.remaining_amount) > 0;
              const days = daysUntilDue(item.due_date);
              const overdue = unpaid && days != null && days < 0;
              const dueSoon = unpaid && days != null && days >= 0 && days <= 3;
              const totalDebt = remainingTotalDebt(item);

              return (
                <tr
                  key={item.id}
                  className={`border-t border-white/5 ${
                    settled
                      ? "bg-emerald-950/45 text-emerald-200"
                      : unpaid
                        ? overdue
                          ? "bg-red-950/45"
                          : dueSoon
                            ? "bg-red-950/25"
                            : "bg-red-950/15"
                        : "bg-[var(--panel)]/60"
                  }`}
                >
                  <td className={`px-3 py-3 font-medium ${settled ? "text-emerald-200" : unpaid ? "text-red-200" : "text-[var(--ink)]"}`}>
                    <span className="inline-flex flex-col gap-1">
                      <span className={`inline-flex items-center gap-2.5 ${settled ? "line-through decoration-emerald-400 decoration-2" : ""}`}>
                        <BankIcon name={item.name} iconUrl={item.icon_url} />
                        <span>{item.name}</span>
                      </span>
                      {settled ? <span className="text-xs font-normal text-emerald-300">{settledCongrats(item)}</span> : null}
                    </span>
                  </td>
                  <td className={`px-3 py-3 ${settled ? "text-emerald-300/80 line-through decoration-emerald-400" : "text-[var(--muted)]"}`}>{debtKindLabel(item.kind)}</td>
                  <td className={`px-3 py-3 ${settled ? "line-through decoration-emerald-400" : ""}`}>{formatGs(item.monthly_amount)}</td>
                  <td className={`px-3 py-3 text-[var(--ok)] ${settled ? "line-through decoration-emerald-400" : ""}`}>{formatGs(item.paid_amount)}</td>
                  <td className={`px-3 py-3 font-medium ${settled ? "text-emerald-300 line-through decoration-emerald-400" : unpaid ? "text-red-400" : "text-[var(--muted)]"}`}>
                    {formatGs(item.remaining_amount)}
                  </td>
                  <td className={`px-3 py-3 font-medium ${settled ? "text-emerald-300" : "text-[var(--ink)]"}`}>
                    {settled ? "Deuda saldada" : formatGs(totalDebt)}
                  </td>
                  <td className={`px-3 py-3 ${settled ? "text-emerald-300/80" : unpaid ? "text-red-300" : "text-[var(--muted)]"}`}>
                    {formatDate(item.due_date)}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        settled
                          ? "bg-emerald-500 text-emerald-950"
                          : !unpaid
                            ? "bg-emerald-900/40 text-emerald-300"
                            : overdue
                              ? "bg-red-600 text-white"
                              : dueSoon
                                ? "bg-red-500/90 text-white"
                                : "bg-red-900/50 text-red-200"
                      }`}
                    >
                      {settled ? "Saldada" : !unpaid ? "Pagado" : formatDaysLeft(days)}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="rounded-lg border border-[#3d5248] px-3 py-1.5 text-[var(--ink)] hover:bg-[var(--chip)]"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy === item.id || settled || Number(item.remaining_amount) <= 0}
                        onClick={(event) => markFullyPaid(item, event.currentTarget)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-white disabled:opacity-40"
                      >
                        <FoodIcon className="h-3.5 w-4 shrink-0" />
                        {busy === item.id ? "…" : "Pagar todo"}
                      </button>
                      <button
                        type="button"
                        disabled={busy === item.id}
                        onClick={() => {
                          setDeleteError("");
                          setPendingDelete(item);
                        }}
                        className="rounded-lg px-3 py-1.5 text-red-200/80 disabled:opacity-40 hover:bg-red-950/30"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pendingDelete ? (
        <HoldDeleteDialog
          name={pendingDelete.name}
          busy={busy === pendingDelete.id}
          error={deleteError}
          onCancel={() => {
            if (busy) return;
            setPendingDelete(null);
            setDeleteError("");
          }}
          onConfirm={() => deleteDebt(pendingDelete)}
        />
      ) : null}

      {editing ? (
        <EditDebtModal
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            router.refresh();
            // si el item sigue en la lista, se actualizará al refresh; cerramos desde el modal
          }}
        />
      ) : null}
    </>
  );
}
