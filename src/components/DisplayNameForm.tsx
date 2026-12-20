"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DisplayNameForm({ displayName }: { displayName: string }) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [msg, setMsg] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    });
    const data = (await res.json()) as { displayName?: string; error?: string };
    if (!res.ok) {
      setMsg(data.error || "Error al guardar");
      return;
    }
    if (data.displayName) setName(data.displayName);
    setMsg("Guardado.");
    router.refresh();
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
      <button type="submit" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white">
        Guardar nombre
      </button>
      {msg ? <p className="text-sm text-[var(--muted)]">{msg}</p> : null}
    </form>
  );
}
