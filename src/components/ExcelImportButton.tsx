"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function ExcelImportButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function onFile(file: File | null) {
    if (!file) return;
    setBusy(true);
    setMsg("");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import/excel", { method: "POST", body });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        months?: number;
        debts?: number;
        items?: number;
        payments?: number;
      };
      if (!res.ok) {
        setMsg(data.error || "Error al importar");
        return;
      }
      setMsg(
        `Importado: ${data.months} meses, ${data.debts} deudas, ${data.items} ítems, ${data.payments} pagos.`,
      );
      router.refresh();
    } catch {
      setMsg("No se pudo subir el archivo");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <p className="text-sm text-[var(--muted)]">
        Subí tu Excel de deudas (mismo formato que &quot;Deudas Mauri.xlsx&quot;). Se reemplazan
        meses, deudas y pagos actuales por lo importado.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white disabled:opacity-60"
      >
        {busy ? "Importando…" : "Importar Excel"}
      </button>
      {msg ? <p className="text-sm text-[var(--muted)]">{msg}</p> : null}
    </div>
  );
}
