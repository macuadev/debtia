"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { notices } from "@/lib/notify";

export function DisplayNameForm({ displayName }: { displayName: string }) {
  const router = useRouter();
  const [name, setName] = useState(displayName);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const data = await notices.promise(
        async () => {
          const res = await fetch("/api/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ displayName: name }),
          });
          const body = (await res.json()) as { displayName?: string; error?: string };
          if (!res.ok) throw new Error(body.error || "No se pudo guardar el nombre");
          return body;
        },
        {
          loading: "Guardando nombre",
          success: "Nombre guardado",
          error: (err) => (err instanceof Error ? err.message : "No se pudo guardar el nombre"),
        },
      );
      if (data.displayName) setName(data.displayName);
      router.refresh();
    } catch {
      return;
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <label className="block text-sm text-[var(--muted)]">
        Nombre para el saludo
        <input
          className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
          value={name}
          maxLength={40}
          autoComplete="nickname"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <p className="text-sm text-[var(--muted)]">Este nombre aparece en el saludo del inicio y en el menú.</p>
      <button type="submit" className="ui-btn ui-btn-primary">
        Guardar nombre
      </button>
    </form>
  );
}
