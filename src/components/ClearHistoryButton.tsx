"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HoldDeleteDialog } from "@/components/HoldDeleteDialog";
import { notices } from "@/lib/notify";

export function ClearHistoryButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function clearHistory() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "No se pudo borrar el historial");
      setOpen(false);
      notices.success("Historial borrado");
      router.push("/historial");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar el historial");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="rounded-lg px-3 py-1.5 text-sm text-red-200/80 disabled:opacity-40 hover:bg-red-950/30"
      >
        Borrar todo el historial
      </button>
      {open ? (
        <HoldDeleteDialog
          name="Todo el historial"
          eyebrow="Eliminar historial"
          description="Se borran todos los meses, las deudas y los pagos. Mantené presionado Eliminar durante 3 segundos para confirmar."
          busy={busy}
          error={error}
          onCancel={() => {
            if (busy) return;
            setOpen(false);
            setError("");
          }}
          onConfirm={() => void clearHistory()}
        />
      ) : null}
    </>
  );
}
