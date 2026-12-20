"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  PET_PREFS_EVENT,
  getPetOption,
  petStatusLabel,
  readPetPrefs,
  readStoredPetKind,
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

export function PetSettings() {
  const prefsKey = useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "1:0");
  const [visibleFlag, minimizedFlag] = prefsKey.split(":");
  const prefs: PetPrefs = {
    visible: visibleFlag !== "0",
    minimized: minimizedFlag === "1",
  };
  const [status, setStatus] = useState<PetStatus | null>(null);
  const pet = getPetOption(readStoredPetKind());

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
        La mascota camina por la pantalla y come cada deuda que pagás. El animal se elige tocándolo.
      </p>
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
