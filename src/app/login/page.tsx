"use client";

import { useState } from "react";
import { notices } from "@/lib/notify";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
    try {
      await notices.promise(
        async () => {
          const res = await fetch(endpoint, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "No se pudo continuar");
          return data;
        },
        {
          loading: mode === "login" ? "Entrando" : "Creando cuenta",
          success: mode === "login" ? "Sesión iniciada" : "Cuenta creada",
          error: (err) => (err instanceof Error ? err.message : "No se pudo continuar"),
          description:
            mode === "signup"
              ? "Si pide confirmación de email, confirmala o creá el usuario desde el panel de Supabase con “Auto Confirm”. Luego iniciá sesión."
              : undefined,
        },
      );
      setLoading(false);
      if (mode === "signup") {
        notices.info(
          "Cuenta creada",
          "Si pide confirmación de email, confirmala o creá el usuario desde el panel de Supabase con “Auto Confirm”. Luego iniciá sesión.",
        );
        setMode("login");
        return;
      }
    } catch {
      setLoading(false);
      return;
    }

    const next = new URLSearchParams(window.location.search).get("next") || "/";
    const dest = next.startsWith("/") && !next.startsWith("//") ? next : "/";
    window.location.assign(dest);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-4 rounded-3xl bg-[var(--panel)]/90 p-8 shadow-2xl ring-1 ring-white/10"
      >
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Acceso privado</p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl">Debtia</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Usá el email/contraseña de tu usuario de Supabase (no mauri@local).
          </p>
        </div>
        <label className="block text-sm text-[var(--muted)]">
          Email
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-[var(--ink)]"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
            required
            autoComplete="email"
          />
        </label>
        <label className="block text-sm text-[var(--muted)]">
          Contraseña
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-[var(--ink)]"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            required
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="ui-btn ui-btn-primary w-full"
        >
          {loading ? "Esperá…" : mode === "login" ? "Entrar" : "Crear cuenta"}
        </button>
        <button
          type="button"
          className="w-full text-sm text-[var(--muted)] hover:text-[var(--ink)]"
          onClick={() => {
            setMode((m) => {
              const next = m === "login" ? "signup" : "login";
              if (next === "signup") {
                notices.info("Crear cuenta", "Completá email y una contraseña de al menos 6 caracteres.");
              }
              return next;
            });
          }}
        >
          {mode === "login" ? "¿Primera vez? Crear cuenta" : "Ya tengo cuenta — Entrar"}
        </button>
      </form>
    </div>
  );
}
