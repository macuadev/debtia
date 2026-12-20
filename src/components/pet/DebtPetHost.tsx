"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { PetMascot } from "@/components/pet/PetMascot";
import {
  DEFAULT_PET_KIND,
  PET_FEED_EVENT,
  PET_KIND_EVENT,
  PET_OPTIONS,
  getPetOption,
  petStatusLabel,
  readStoredPetKind,
  savePetKind,
  type PetFeedDetail,
  type PetStatus,
} from "@/lib/pet";

const FALLBACK: PetStatus = {
  mood: "waiting",
  lastPaidAt: null,
  daysSinceFed: null,
  paymentCount: 0,
};

function subscribePetKind(onStoreChange: () => void) {
  window.addEventListener(PET_KIND_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_KIND_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function DebtPetHost({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<PetStatus>(FALLBACK);
  const kind = useSyncExternalStore(subscribePetKind, readStoredPetKind, () => DEFAULT_PET_KIND);
  const [eating, setEating] = useState(false);
  const [congrats, setCongrats] = useState<string | null>(null);
  const [billFlying, setBillFlying] = useState(false);
  const pet = getPetOption(kind);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pet")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PetStatus | null) => {
        if (!cancelled && data) setStatus(data);
      })
      .catch(() => {
        // La mascota es decorativa: si falla la lectura, se queda en el último estado.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onFeed(event: Event) {
      const detail = (event as CustomEvent<PetFeedDetail>).detail ?? {};
      const debtName = detail.debtName?.trim();
      const current = getPetOption(readStoredPetKind());
      setEating(true);
      setBillFlying(true);
      setCongrats(
        debtName
          ? `¡Felicitaciones! ${current.name} se comió la deuda de ${debtName}.`
          : `¡Felicitaciones! ${current.name} se comió una deuda.`,
      );
      setStatus((prev) => ({
        ...prev,
        mood: "fed",
        daysSinceFed: 0,
        lastPaidAt: new Date().toISOString().slice(0, 10),
        paymentCount: prev.paymentCount + 1,
      }));
      window.setTimeout(() => setBillFlying(false), 900);
      window.setTimeout(() => setEating(false), 1400);
      window.setTimeout(() => setCongrats(null), 3200);
      fetch("/api/pet")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: PetStatus | null) => {
          if (data) setStatus(data);
        })
        .catch(() => undefined);
    }

    window.addEventListener(PET_FEED_EVENT, onFeed);
    return () => window.removeEventListener(PET_FEED_EVENT, onFeed);
  }, []);

  return (
    <>
      {children}
      <style>{`
        @keyframes pet-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pet-chomp {
          0%, 100% { transform: translateY(0) scale(1); }
          35% { transform: translateY(-6px) scale(1.06); }
          60% { transform: translateY(0) scale(0.98); }
        }
        @keyframes pet-bill {
          0% { transform: translate(-70px, -10px) rotate(-12deg); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translate(18px, 18px) rotate(8deg) scale(0.4); opacity: 0; }
        }
        .pet-bob { animation: pet-bob 2.4s ease-in-out infinite; }
        .pet-chomp { animation: pet-chomp 0.7s ease-in-out 2; }
        .pet-bill { animation: pet-bill 0.9s ease-in forwards; }
        @media (prefers-reduced-motion: reduce) {
          .pet-bob, .pet-chomp, .pet-bill { animation: none; }
        }
      `}</style>

      {congrats ? (
        <div
          className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4"
          role="status"
          aria-live="polite"
        >
          <p className="rounded-2xl bg-[var(--panel)]/95 px-4 py-3 text-center text-sm font-medium text-[var(--ok)] shadow-2xl ring-1 ring-white/10">
            {congrats}
          </p>
        </div>
      ) : null}

      <aside
        className="fixed bottom-4 right-4 z-30 w-[12.5rem] rounded-3xl bg-[var(--panel)]/95 p-3 shadow-2xl ring-1 ring-white/10"
        aria-label="Mascota que come deudas"
      >
        <div className="relative flex justify-center">
          {billFlying ? (
            <span className="pet-bill absolute left-2 top-6 text-2xl" aria-hidden>
              🧾
            </span>
          ) : null}
          <PetMascot kind={kind} mood={status.mood} eating={eating} />
        </div>
        <p className="text-center font-[family-name:var(--font-display)] text-lg text-[var(--ink)]">
          {pet.name} <span aria-hidden>{pet.emoji}</span>
        </p>
        <p className="mt-1 text-center text-xs leading-snug text-[var(--muted)]">
          {petStatusLabel(status, pet.name)}
        </p>
        <div className="mt-2 flex justify-center gap-1" role="group" aria-label="Elegir mascota">
          {PET_OPTIONS.map((option) => {
            const selected = option.id === kind;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                aria-label={option.label}
                title={option.label}
                onClick={() => savePetKind(option.id)}
                className={`rounded-full px-2 py-1 text-sm ${
                  selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                }`}
              >
                <span aria-hidden>{option.emoji}</span>
                <span className="sr-only">{option.label}</span>
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
}
