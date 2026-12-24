"use client";

import { useEffect, useRef, useState } from "react";
import type { DebtKind, MonthItem } from "@/lib/types";
import { BankIcon } from "@/lib/bank-icons";
import { ICON_ACCEPT } from "@/lib/icon-formats";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { DEBT_KINDS, formatAmount, formatGs, maskAmountInput, parseAmount } from "@/lib/money";
import { HoldDeleteDialog } from "@/components/HoldDeleteDialog";
import { UndoPaymentsDialog } from "@/components/UndoPaymentsDialog";
import { FoodIcon } from "@/components/pet/FoodIcon";
import { feedDebtPet, feedOrigin } from "@/lib/pet";
import { notices } from "@/lib/notify";

type Props = {
  item: MonthItem;
  busy?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export function EditDebtModal({ item, busy = false, onClose, onSaved }: Props) {
  const [name, setName] = useState(item.name);
  const [total, setTotal] = useState(formatAmount(item.total_amount));
  const [monthly, setMonthly] = useState(formatAmount(item.monthly_amount));
  const [paid, setPaid] = useState(formatAmount(item.paid_amount));
  const [dueDate, setDueDate] = useState(item.due_date ?? "");
  const [kind, setKind] = useState<DebtKind>(item.kind);
  const [iconUrl, setIconUrl] = useState<string | null>(item.icon_url ?? null);
  const [payNow, setPayNow] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [uploadingIcon, setUploadingIcon] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const payAllRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setName(item.name);
    setTotal(formatAmount(item.total_amount));
    setMonthly(formatAmount(item.monthly_amount));
    setPaid(formatAmount(item.paid_amount));
    setDueDate(item.due_date ?? "");
    setKind(item.kind);
    setIconUrl(item.icon_url ?? null);
    setPayNow("");
    setError("");
  }, [item]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !confirmUndo && !confirmDelete) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, confirmUndo, confirmDelete]);

  const monthlyN = parseAmount(monthly);
  const paidN = parseAmount(paid);
  const remainingPreview = Math.max(0, monthlyN - paidN);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const extraPay = parseAmount(payNow);
      await notices.promise(
        async () => {
          const res = await fetch("/api/month-items", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: item.id,
              name: name.trim(),
              total_amount: parseAmount(total),
              monthly_amount: monthlyN,
              paid_amount: paidN,
              due_date: dueDate || null,
              kind,
              is_subscription: kind === "subscription",
            }),
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "No se pudo guardar");
          }
          if (extraPay > 0) {
            const payRes = await fetch("/api/payments", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ monthItemId: item.id, amount: extraPay, note: "Pago desde edición" }),
            });
            if (!payRes.ok) {
              const data = await payRes.json();
              throw new Error(data.error || "Guardado, pero falló el pago extra");
            }
            feedDebtPet({ debtName: item.name, ...feedOrigin(saveRef.current) });
          }
        },
        {
          loading: "Actualizando deuda",
          success: extraPay > 0 ? "Deuda actualizada y pago registrado" : "Deuda actualizada",
          error: (err) => (err instanceof Error ? err.message : "No se pudo actualizar la deuda"),
          description: item.name,
        },
      );
      setSaving(false);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
      setSaving(false);
    }
  }

  async function markAllPaid() {
    const rem = Math.max(0, Number(item.remaining_amount));
    if (rem <= 0) return;
    setSaving(true);
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/payments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ monthItemId: item.id, amount: rem, note: "Pago completo" }),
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
      feedDebtPet({ debtName: item.name, ...feedOrigin(payAllRef.current) });
      notices.success("Pago registrado", item.name);
      onSaved();
      onClose();
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  }

  async function deleteDebt() {
    setSaving(true);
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
      onSaved();
      onClose();
    } catch {
      setError("No se pudo eliminar la deuda");
    } finally {
      setSaving(false);
    }
  }

  async function revertPaid() {
    if (Number(item.paid_amount) <= 0) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthItemId: item.id, paidAmount: 0 }),
      });
      if (!res.ok) throw new Error("No se pudieron revertir los pagos");
      setConfirmUndo(false);
      onSaved();
      onClose();
    } catch {
      setError("No se pudieron revertir los pagos");
    } finally {
      setSaving(false);
    }
  }

  async function onIconSelected(file: File | null) {
    if (!file) return;
    setError("");
    setUploadingIcon(true);
    try {
      const data = await notices.promise(
        async () => {
          const body = new FormData();
          body.set("file", file);
          body.set("itemId", item.id);
          const res = await fetch("/api/icons", { method: "POST", body });
          const payload = await res.json();
          if (!res.ok) throw new Error(payload.error || "No se pudo subir el icono");
          return payload as { iconUrl?: string | null };
        },
        {
          loading: "Subiendo icono",
          success: "Icono actualizado",
          error: (err) => (err instanceof Error ? err.message : "No se pudo subir el icono"),
          description: item.name,
        },
      );
      setIconUrl(data.iconUrl ?? null);
      setUploadingIcon(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red al subir el icono");
      setUploadingIcon(false);
    }
  }

  async function clearCustomIcon() {
    setError("");
    setUploadingIcon(true);
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/icons", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ itemId: item.id }),
          });
          const payload = await res.json();
          if (!res.ok) throw new Error(payload.error || "No se pudo quitar el icono");
        },
        {
          loading: "Quitando icono",
          success: "Icono quitado",
          error: (err) => (err instanceof Error ? err.message : "No se pudo quitar el icono"),
          description: item.name,
        },
      );
      setIconUrl(null);
      setUploadingIcon(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red al quitar el icono");
      setUploadingIcon(false);
    }
  }

  const locked = busy || saving || uploadingIcon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-debt-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[var(--panel)] p-5 shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BankIcon name={name || item.name} iconUrl={iconUrl} />
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted)]">Editar deuda</p>
              <h2 id="edit-debt-title" className="font-[family-name:var(--font-display)] text-2xl text-[var(--ink)]">
                {item.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={save} className="space-y-3">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="mb-2 text-sm text-[var(--muted)]">Icono</p>
            <div className="flex flex-wrap items-center gap-3">
              <BankIcon name={name || item.name} iconUrl={iconUrl} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg bg-[var(--chip)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-50"
                >
                  {uploadingIcon ? "Subiendo…" : "Subir icono"}
                </button>
                {iconUrl ? (
                  <button
                    type="button"
                    disabled={locked}
                    onClick={clearCustomIcon}
                    className="rounded-lg border border-white/15 px-3 py-2 text-sm text-[var(--muted)] disabled:opacity-50"
                  >
                    Usar automático
                  </button>
                ) : null}
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ICON_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                e.target.value = "";
                void onIconSelected(file);
              }}
            />
            <p className="mt-2 text-xs text-[var(--muted)]">
              PNG, JPG, WEBP, SVG, GIF, ICO o BMP. Máx. 1 MB. Se aplica a todos los meses con el mismo nombre.
            </p>
          </div>

          <label className="block text-sm text-[var(--muted)]">
            Nombre
            <input
              required
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={locked}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[var(--muted)]">
              Monto total
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                value={total}
                onChange={(e) => setTotal(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              Cuota del mes
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                value={monthly}
                onChange={(e) => setMonthly(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              Pagado
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ok)]"
                value={paid}
                onChange={(e) => setPaid(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              A pagar (preview)
              <div className="mt-1 rounded-lg border border-red-500/30 bg-red-950/30 px-3 py-2 font-medium text-red-300">
                {formatGs(remainingPreview)}
              </div>
            </label>
          </div>

          <label className="block text-sm text-[var(--muted)]">
            Vencimiento
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={locked}
            />
          </label>

          <ChoiceSelect
            label="Tipo"
            value={kind}
            disabled={locked}
            options={DEBT_KINDS.map((option) => ({ value: option.value, label: option.label }))}
            onChange={(value) => setKind(value)}
          />

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="mb-2 text-sm text-[var(--muted)]">Registrar un pago adicional</p>
            <div className="flex flex-wrap gap-2">
              <input
                inputMode="numeric"
                className="min-w-[140px] flex-1 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                placeholder="Monto (ej. 500.000)"
                value={payNow}
                onChange={(e) => setPayNow(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">
              Se suma al pagado al guardar. También podés editar “Pagado” arriba.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              ref={saveRef}
              type="submit"
              disabled={locked}
              className="ui-btn ui-btn-primary disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={onClose}
              className="rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              ref={payAllRef}
              type="button"
              disabled={locked || Number(item.remaining_amount) <= 0}
              onClick={markAllPaid}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)] disabled:opacity-40"
            >
              <FoodIcon className="h-4 w-5 shrink-0" />
              Pagar todo
            </button>
            <button
              type="button"
              disabled={locked || Number(item.paid_amount) <= 0}
              onClick={() => setConfirmUndo(true)}
              className="rounded-lg border border-[var(--warn)]/40 px-4 py-2 text-[var(--warn)] disabled:opacity-40"
            >
              Deshacer pagos
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => setConfirmDelete(true)}
              className="rounded-lg border border-red-400/40 px-4 py-2 text-red-200 disabled:opacity-40"
            >
              Eliminar deuda
            </button>
          </div>
        </form>
      </div>
      {confirmUndo ? (
        <UndoPaymentsDialog
          name={item.name}
          busy={saving}
          error={error}
          onReject={() => {
            if (!saving) {
              setConfirmUndo(false);
              setError("");
            }
          }}
          onAccept={revertPaid}
        />
      ) : null}
      {confirmDelete ? (
        <HoldDeleteDialog
          name={item.name}
          busy={saving}
          error={error}
          onCancel={() => {
            if (!saving) setConfirmDelete(false);
          }}
          onConfirm={deleteDebt}
        />
      ) : null}
    </div>
  );
}
