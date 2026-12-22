"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { NotificationPrefs } from "@/lib/types";
import { Switch } from "@/components/ui/Switch";
import { notices } from "@/lib/notify";

export function PrefsForm({ prefs }: { prefs: NotificationPrefs }) {
  const router = useRouter();
  const [emailEnabled, setEmailEnabled] = useState(prefs.email_enabled);
  const [pushEnabled, setPushEnabled] = useState(prefs.push_enabled);
  const [weekly, setWeekly] = useState(prefs.weekly_unpaid_reminder);
  const [days, setDays] = useState(
    Array.isArray(prefs?.remind_days) ? prefs.remind_days.join(",") : "3,1,0",
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const remind_days = days
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n));
    try {
      await notices.promise(
        async () => {
          const res = await fetch("/api/prefs", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email_enabled: emailEnabled,
              push_enabled: pushEnabled,
              weekly_unpaid_reminder: weekly,
              remind_days,
            }),
          });
          if (!res.ok) throw new Error("No se pudieron guardar las preferencias");
        },
        {
          loading: "Guardando preferencias",
          success: "Preferencias guardadas",
          error: "No se pudieron guardar las preferencias",
        },
      );
      router.refresh();
    } catch {
      return;
    }
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <Switch checked={emailEnabled} onChange={setEmailEnabled} label="Email de recordatorios" />
      <Switch checked={pushEnabled} onChange={setPushEnabled} label="Push del navegador" />
      <Switch checked={weekly} onChange={setWeekly} label="Recordatorio semanal si falta cargar pagos" />
      <label className="block text-sm text-[var(--muted)]">
        Días de anticipación (ej. 3,1,0)
        <input
          className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </label>
      <button type="submit" className="ui-btn ui-btn-primary">
        Guardar preferencias
      </button>
    </form>
  );
}
