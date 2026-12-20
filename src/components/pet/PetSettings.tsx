"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PET_KIND,
  PET_KIND_EVENT,
  PET_OPTIONS,
  PET_PREFS_EVENT,
  getPetOption,
  petStatusLabel,
  readPetPrefs,
  readStoredPetKind,
  savePetKind,
  savePetPrefs,
  type PetPrefs,
  type PetStatus,
} from "@/lib/pet";

function subscribePrefs(onStoreChange: () => void) {
  window.addEventListener(PET_PREFS_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_PREFS_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function prefsSnapshot() {
  const prefs = readPetPrefs();
  return `${prefs.visible ? 1 : 0}:${prefs.minimized ? 1 : 0}`;
}

function subscribeKind(onStoreChange: () => void) {
  window.addEventListener(PET_KIND_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_KIND_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function PetSettings() {
  const prefsKey = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "1:0");
  const [visibleFlag, minimizedFlag] = prefsKey.split(":");
  const prefs: PetPrefs = {
    visible: visibleFlag !== "0",
    minimized: minimizedFlag === "1",
  };
  const [status, setStatus] = useState<PetStatus | null>(null);
  const kind = useSyncExternalStore(subscribeKind, readStoredPetKind, () => DEFAULT_PET_KIND);
  const pet = getPetOption(kind);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pet")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PetStatus | null) => {
        if (!cancelled && data) setStatus(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <p className="text-sm text-[var(--muted)]">
        La mascota camina por la pantalla y come cada deuda que pagás. También podés elegirla tocándola.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Elegir mascota">
        {PET_OPTIONS.map((option) => {
          const selected = option.id === kind;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => savePetKind(option.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
              }`}
            >
              <span aria-hidden>{option.emoji}</span> {option.label}
            </button>
          );
        })}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={prefs.visible}
          onChange={(e) => savePetPrefs({ visible: e.target.checked })}
        />
        Mostrar mascota
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={prefs.minimized}
          disabled={!prefs.visible}
          onChange={(e) => savePetPrefs({ minimized: e.target.checked })}
        />
        Minimizar mascota
      </label>
      {status ? (
        <p className="text-sm text-[var(--muted)]">{petStatusLabel(status, pet.name)}</p>
      ) : null}
    </div>
  );
}
