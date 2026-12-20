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

export const NAV_HIDDEN_KEY = "debtia.navHidden";
export const NAV_EVENT = "debtia:nav-hidden";

export function subscribeNav(onStoreChange: () => void) {
  window.addEventListener(NAV_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(NAV_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function navHiddenSnapshot() {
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

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--panel)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)]">
            Debtia
          </Link>
          <div className="flex items-center gap-2 text-sm">
            {userName ? (
              <span className="max-w-[10rem] truncate px-2 py-1.5 text-[var(--ink)]" title={userName}>
                {userName}
              </span>
            ) : null}
            <button
              type="button"
              onClick={logout}
              className="rounded-md px-3 py-1.5 text-[var(--muted)] hover:bg-[var(--chip)]"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      {hidden ? (
        <button
          type="button"
          onClick={() => saveNavHidden(false)}
          className="fixed bottom-28 right-3 z-40 rounded-full bg-[var(--panel)]/95 px-3 py-1.5 text-sm text-[var(--ink)] shadow-lg ring-1 ring-white/10"
        >
          Mostrar menú
        </button>
      ) : (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--panel)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
          aria-label="Navegación"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-[repeat(4,minmax(0,1fr))_auto] items-stretch px-1 py-1 text-sm">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex min-h-12 items-center justify-center rounded-xl px-1 text-center text-xs sm:text-sm ${
                    active
                      ? "bg-[var(--accent)] font-medium text-white"
                      : "text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => saveNavHidden(true)}
              className="flex min-h-12 shrink-0 items-center justify-center rounded-xl px-3 text-xs text-[var(--muted)] hover:bg-[var(--chip)] sm:text-sm"
            >
              Ocultar
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
