"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/deudas", label: "Deudas" },
  { href: "/historial", label: "Historial" },
  { href: "/ajustes", label: "Ajustes" },
];

const NAV_HIDDEN_KEY = "debtia.navHidden";
const NAV_EVENT = "debtia:nav-hidden";

function subscribeNav(onStoreChange: () => void) {
  window.addEventListener(NAV_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(NAV_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function navHiddenSnapshot() {
  return window.localStorage.getItem(NAV_HIDDEN_KEY) === "1";
}

function saveNavHidden(hidden: boolean) {
  window.localStorage.setItem(NAV_HIDDEN_KEY, hidden ? "1" : "0");
  window.dispatchEvent(new Event(NAV_EVENT));
}

export function AppNav({ userName }: { userName?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const hidden = useSyncExternalStore(subscribeNav, navHiddenSnapshot, () => false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => saveNavHidden(false)}
        className="fixed right-3 top-3 z-30 rounded-full bg-[var(--panel)]/95 px-3 py-1.5 text-sm text-[var(--ink)] shadow-lg ring-1 ring-white/10"
      >
        Mostrar menú
      </button>
    );
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--panel)]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)]">
          Debtia
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-3 py-1.5 transition ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          {userName ? (
            <span className="ml-2 hidden max-w-[10rem] truncate px-2 py-1.5 text-[var(--ink)] sm:inline" title={userName}>
              {userName}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => saveNavHidden(true)}
            className="rounded-md px-3 py-1.5 text-[var(--muted)] hover:bg-[var(--chip)]"
          >
            Ocultar
          </button>
          <button
            type="button"
            onClick={logout}
            className="rounded-md px-3 py-1.5 text-[var(--muted)] hover:bg-[var(--chip)]"
          >
            Salir
          </button>
        </nav>
      </div>
    </header>
  );
}
