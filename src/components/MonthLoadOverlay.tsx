"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { sileo } from "sileo";

const EVENT = "debtia-month-load";

export type MonthLoadDetail = {
  label: string;
  year: number;
  month: number;
};

export function startMonthLoad(detail: MonthLoadDetail) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

function MonthLoadOverlayInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState<MonthLoadDetail | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    function onStart(event: Event) {
      const detail = (event as CustomEvent<MonthLoadDetail>).detail;
      startedAt.current = Date.now();
      setPending(detail);
      sileo.info({
        title: `Cargando ${detail.label}, trayendo datos`,
        description: "Estamos trayendo las deudas de ese mes.",
        position: "top-center",
        duration: 2400,
      });
    }
    window.addEventListener(EVENT, onStart);
    return () => window.removeEventListener(EVENT, onStart);
  }, []);

  useEffect(() => {
    if (!pending) return;
    const year = Number(searchParams.get("y"));
    const month = Number(searchParams.get("m"));
    if (year !== pending.year || month !== pending.month) return;
    const wait = Math.max(0, 700 - (Date.now() - startedAt.current));
    const timer = window.setTimeout(() => setPending(null), wait);
    return () => window.clearTimeout(timer);
  }, [pathname, searchParams, pending]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPending(null), 8000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4" role="status" aria-live="polite">
      <div className="w-full max-w-md space-y-4 rounded-3xl bg-[var(--panel)] p-6 shadow-2xl ring-1 ring-white/10">
        <div className="flex items-center gap-3 text-sm text-[var(--ink)]">
          <span className="ui-loader" aria-hidden="true" />
          <p>Cargando {pending.label}, trayendo datos</p>
        </div>
        <div className="space-y-2">
          <div className="h-4 w-40 rounded bg-[var(--chip)]" />
          <div className="h-16 rounded-2xl bg-[var(--chip)]" />
          <div className="h-16 rounded-2xl bg-[var(--chip)]" />
          <div className="h-16 rounded-2xl bg-[var(--chip)]" />
        </div>
      </div>
    </div>
  );
}

export function MonthLoadOverlay() {
  return (
    <Suspense fallback={null}>
      <MonthLoadOverlayInner />
    </Suspense>
  );
}
