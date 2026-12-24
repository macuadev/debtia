"use client";

import { useEffect } from "react";

export function UndoPaymentsDialog({
  name,
  busy,
  error,
  onReject,
  onAccept,
}: {
  name: string;
  busy?: boolean;
  error?: string;
  onReject: () => void;
  onAccept: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onReject();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onReject]);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 px-4"
      role="presentation"
      onClick={(event) => event.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="undo-payments-title"
        className="w-full max-w-md rounded-3xl bg-[var(--panel)] p-6 shadow-2xl ring-1 ring-white/10"
      >
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--warn)]">Deshacer pagos</p>
        <h2 id="undo-payments-title" className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--ink)]">
          ¿Revertir los pagos de {name}?
        </h2>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Se borran los pagos registrados de esta deuda y el monto vuelve a quedar pendiente.
        </p>
        {error ? <p className="mt-3 text-sm text-red-200">{error}</p> : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onReject}
            className="rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)] disabled:opacity-50"
          >
            Rechazar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onAccept}
            className="rounded-lg border border-[var(--warn)]/50 px-4 py-2 text-[var(--warn)] disabled:opacity-50"
          >
            Deshacer
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onAccept}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white disabled:opacity-50"
          >
            {busy ? "Deshaciendo…" : "Aceptar"}
          </button>
        </div>
      </div>
    </div>
  );
}
