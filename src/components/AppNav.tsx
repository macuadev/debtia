"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

const links = [
  { href: "/", label: "Dashboard", icon: "home" },
  { href: "/deudas", label: "Deudas", icon: "card" },
  { href: "/historial", label: "Historial", icon: "clock" },
  { href: "/ajustes", label: "Ajustes", icon: "gear" },
] as const;

function NavIcon({ name }: { name: "home" | "card" | "clock" | "gear" | "eye" | "eye-off" }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-6 w-6",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "home") {
    return (
      <svg {...common}>
        <path d="M4 11.5 12 4l8 7.5" />
        <path d="M6.5 10.5V20h11v-9.5" />
      </svg>
    );
  }
  if (name === "card") {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <path d="M3 10h18" />
        <path d="M7 14h4" />
      </svg>
    );
  }
  if (name === "clock") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4.5l3 1.5" />
      </svg>
    );
  }
  if (name === "gear") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3.5v2.2M12 18.3v2.2M4.8 6.8l1.6 1.6M17.6 15.6l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.8 17.2l1.6-1.6M17.6 8.4l1.6-1.6" />
      </svg>
    );
  }
  if (name === "eye-off") {
    return (
      <svg {...common}>
        <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
        <circle cx="12" cy="12" r="2.4" />
        <path d="M4 20 20 4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  );
}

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
          aria-label="Mostrar menú"
          title="Mostrar menú"
          className="fixed bottom-28 right-3 z-40 rounded-full bg-[var(--panel)]/95 p-2 text-[var(--ink)] shadow-lg ring-1 ring-white/10"
        >
          <NavIcon name="eye" />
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
                  aria-label={link.label}
                  title={link.label}
                  className={`flex min-h-12 items-center justify-center rounded-xl px-1 ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
                  }`}
                >
                  <NavIcon name={link.icon} />
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => saveNavHidden(true)}
              aria-label="Ocultar"
              title="Ocultar"
              className="flex min-h-12 shrink-0 items-center justify-center rounded-xl px-3 text-[var(--muted)] hover:bg-[var(--chip)]"
            >
              <NavIcon name="eye" />
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
