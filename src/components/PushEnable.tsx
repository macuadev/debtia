"use client";

import { notices } from "@/lib/notify";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushEnable() {
  async function enable() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        notices.warning("Tu navegador no soporta push.");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        notices.warning("Permiso denegado.");
        return;
      }
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) {
        notices.error("Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY en el entorno.");
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      const json = sub.toJSON();
      await notices.promise(
        async () => {
          const res = await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: json.endpoint,
              keys: json.keys,
            }),
          });
          if (!res.ok) throw new Error("No se pudo activar el push");
        },
        {
          loading: "Activando push",
          success: "Push activado en este dispositivo.",
          error: "No se pudo activar el push",
        },
      );
    } catch (err) {
      if (err instanceof Error && err.message === "No se pudo activar el push") return;
      notices.error(err instanceof Error ? err.message : "Error activando push");
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={enable}
        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white"
      >
        Activar notificaciones push
      </button>
    </div>
  );
}
