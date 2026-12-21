"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { PetMascot } from "@/components/pet/PetMascot";
import {
  CAT_STYLES,
  DOG_BREEDS,
  PET_PATTERNS,
  DEFAULT_PET_KIND,
  FUR_SWATCHES,
  PET_APPEARANCE_EVENT,
  PET_KIND_EVENT,
  PET_NAME_MAX,
  PET_NAMES_EVENT,
  PET_OPTIONS,
  PET_PREFS_EVENT,
  defaultPetLooksSnapshot,
  defaultPetNamesSnapshot,
  getPetOption,
  petLooksSnapshot,
  petNamesSnapshot,
  petStatusLabel,
  readPetNames,
  readPetPrefs,
  readStoredPetKind,
  savePetKind,
  savePetLook,
  savePetName,
  savePetPrefs,
  type CatStyle,
  type DogBreed,
  type PetKind,
  type PetPattern,
  type PetLook,
  type PetNames,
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

function subscribeLooks(onStoreChange: () => void) {
  window.addEventListener(PET_APPEARANCE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_APPEARANCE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeNames(onStoreChange: () => void) {
  window.addEventListener(PET_NAMES_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_NAMES_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function PetNameForm({ kind, petName }: { kind: PetKind; petName: string }) {
  const [draftName, setDraftName] = useState(petName);
  const label = getPetOption(kind).label.toLowerCase();

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        savePetName(kind, draftName);
      }}
    >
      <label className="block text-sm text-[var(--muted)]">
        Nombre de {label}
        <span className="mt-1 flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={draftName}
            maxLength={PET_NAME_MAX}
            aria-label={`Nombre de ${label}`}
            onChange={(event) => setDraftName(event.target.value)}
          />
          <button type="submit" className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white">
            Guardar nombre
          </button>
        </span>
      </label>
    </form>
  );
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
  const looksKey = useSyncExternalStore(subscribeLooks, petLooksSnapshot, defaultPetLooksSnapshot);
  const look = (JSON.parse(looksKey) as Record<PetKind, PetLook>)[kind];
  const namesKey = useSyncExternalStore(subscribeNames, petNamesSnapshot, defaultPetNamesSnapshot);
  const names = JSON.parse(namesKey) as PetNames;
  const petName = names[kind] ?? readPetNames()[kind];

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
    <div className="space-y-4 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <p className="text-sm text-[var(--muted)]">
        La mascota camina por la pantalla y come cada deuda que pagás. El color y el estilo se aplican al instante.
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

      <PetNameForm key={kind} kind={kind} petName={petName} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-72 w-80 items-end justify-center rounded-2xl bg-black/20">
            <PetMascot
              kind={kind}
              mood={status?.mood ?? "fed"}
              look={look}
              walking={status?.mood !== "dead"}
              preview
            />
          </div>
          <p className="max-w-80 text-center text-xs text-[var(--muted)]">Arrastrá para girar. Doble toque lo vuelve al frente.</p>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          {kind !== "cat" || look.catStyle === "clasico" ? (
            <ColorPicker
              label="Color de la mascota"
              value={look.fur}
              swatches={FUR_SWATCHES}
              onChange={(fur) => savePetLook(kind, { fur })}
            />
          ) : (
            <p className="text-sm text-[var(--muted)]">El color del pelaje se elige en el estilo Clásico.</p>
          )}
          {kind === "cat" ? (
            <div>
              <p className="mb-2 text-sm text-[var(--muted)]">Estilo del gatito</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Estilo del gatito">
                {CAT_STYLES.map((style) => {
                  const selected = style.id === look.catStyle;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => savePetLook(kind, { catStyle: style.id as CatStyle })}
                      className={`rounded-full px-3 py-1.5 text-sm ${
                        selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                      }`}
                    >
                      {style.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {kind === "dog" ? (
            <div>
              <p className="mb-2 text-sm text-[var(--muted)]">Raza del perrito</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Raza del perrito">
                {DOG_BREEDS.map((breed) => {
                  const selected = breed.id === look.dogBreed;
                  return (
                    <button
                      key={breed.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => savePetLook(kind, { dogBreed: breed.id as DogBreed })}
                      className={`rounded-full px-3 py-1.5 text-sm ${
                        selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                      }`}
                    >
                      {breed.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {kind === "cat" || kind === "dog" ? (
            <div>
              <p className="mb-2 text-sm text-[var(--muted)]">{kind === "dog" ? "Manchas del perrito" : "Manchas del gatito"}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={kind === "dog" ? "Manchas del perrito" : "Manchas del gatito"}>
                {PET_PATTERNS.map((pattern) => {
                  const selected = pattern.id === look.pattern;
                  return (
                    <button
                      key={pattern.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => savePetLook(kind, { pattern: pattern.id as PetPattern })}
                      className={`rounded-full px-3 py-1.5 text-sm ${
                        selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                      }`}
                    >
                      {pattern.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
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
        <p className="text-sm text-[var(--muted)]">{petStatusLabel(status, petName)}</p>
      ) : null}
    </div>
  );
}

function ColorPicker({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: readonly { id: string; label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted)]">{label}</p>
        <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
          Personalizado
          <input
            type="color"
            value={value}
            aria-label={`${label} personalizado`}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {swatches.map((swatch) => {
          const selected = swatch.value.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={swatch.id}
              type="button"
              aria-pressed={selected}
              aria-label={swatch.label}
              title={swatch.label}
              onClick={() => onChange(swatch.value)}
              className={`h-8 w-8 rounded-full ring-2 ${selected ? "ring-[var(--ok)]" : "ring-white/15"}`}
              style={{ background: swatch.value }}
            />
          );
        })}
      </div>
    </div>
  );
}
