"use client";

import { useEffect, useRef, useState } from "react";

const HOLD_MS = 3000;

export function HoldDeleteDialog({
  name,
  eyebrow = "Eliminar deuda",
  description = "Esta línea se borra del mes. Mantené presionado Eliminar durante 3 segundos para confirmar.",
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  name: string;
  eyebrow?: string;
  description?: string;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [seenError, setSeenError] = useState(error);
  const frame = useRef<number | null>(null);
  const started = useRef<number | null>(null);
  const done = useRef(false);

  if (error !== seenError) {
    setSeenError(error);
    if (error) {
      done.current = false;
      setProgress(0);
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  useEffect(() => {
    return () => stopHold();
  }, []);

  function stopHold() {
    if (frame.current != null) cancelAnimationFrame(frame.current);
    frame.current = null;
    started.current = null;
    if (!done.current) setProgress(0);
  }

  function tick(now: number) {
    if (started.current == null) return;
    const next = Math.min(1, (now - started.current) / HOLD_MS);
    setProgress(next);
    if (next >= 1) {
      done.current = true;
      frame.current = null;
      onConfirm();
      return;
    }
    frame.current = requestAnimationFrame(tick);
  }

  function startHold() {
    if (busy || done.current) return;
    started.current = performance.now();
    frame.current = requestAnimationFrame(tick);
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hold-delete-title"
        className="w-full max-w-md rounded-3xl bg-[var(--panel)] p-6 shadow-2xl ring-1 ring-white/10"
      >
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{eyebrow}</p>
        <h2 id="hold-delete-title" className="mt-2 font-[family-name:var(--font-display)] text-3xl text-[var(--ink)]">
          {name}
        </h2>
        <p className="mt-3 text-sm text-[var(--muted)]">{description}</p>
        {error ? <p className="mt-3 text-sm text-red-200">{error}</p> : null}
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-12 rounded-xl border border-[#3d5248] text-[var(--ink)] disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={busy}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            className="relative h-12 overflow-hidden rounded-xl bg-red-700 text-white disabled:opacity-40"
          >
            <span
              className="absolute inset-y-0 left-0 bg-red-500"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
            <span className="relative">
              {busy ? "Eliminando…" : progress > 0 ? "Seguí presionando" : "Mantener para eliminar"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
