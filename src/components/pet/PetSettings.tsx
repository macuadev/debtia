"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Switch } from "@/components/ui/Switch";
import { BowlStudio } from "@/components/pet/BowlStudio";
import { PetMascot } from "@/components/pet/PetMascot";
import { PetPhotoImport } from "@/components/pet/PetPhotoImport";
import { PetZonePainter } from "@/components/pet/PetZonePainter";
import {
  BOWL_NAME_MAX,
  BOWL_SWATCHES,
  CAT_STYLES,
  DOG_BREEDS,
  PET_PATTERNS,
  PET_SCALE_MAX,
  PET_SCALE_MIN,
  DEFAULT_PET_KIND,
  FUR_SWATCHES,
  PET_APPEARANCE_EVENT,
  PET_BOWL_EVENT,
  PET_KIND_EVENT,
  PET_NAME_MAX,
  PET_NAMES_EVENT,
  PET_OPTIONS,
  PET_PREFS_EVENT,
  PET_SCALE_EVENT,
  PET_STYLES_EVENT,
  bowlLookSnapshot,
  defaultBowlLookSnapshot,
  defaultPetLooksSnapshot,
  defaultPetNamesSnapshot,
  defaultPetScaleSnapshot,
  defaultPetStylesSnapshot,
  lookFromCatStyle,
  lookFromDogBreed,
  petStylesSnapshot,
  resetPetLooks,
  savePetStyle,
  getPetOption,
  petLooksSnapshot,
  petNamesSnapshot,
  petScaleSnapshot,
  petStatusLabel,
  readPetNames,
  readPetPrefs,
  readStoredPetKind,
  saveBowlLook,
  savePetKind,
  savePetLook,
  savePetName,
  savePetPrefs,
  savePetScale,
  type PetKind,
  type PetPattern,
  type BowlLook,
  type PetLook,
  type SavedPetStyle,
  type PetNames,
  type PetPrefs,
  type PetStatus,
} from "@/lib/pet";
import { notices } from "@/lib/notify";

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

function subscribeStyles(onStoreChange: () => void) {
  window.addEventListener(PET_STYLES_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_STYLES_EVENT, onStoreChange);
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

function subscribeBowl(onStoreChange: () => void) {
  window.addEventListener(PET_BOWL_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_BOWL_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeScale(onStoreChange: () => void) {
  window.addEventListener(PET_SCALE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("resize", onStoreChange);
  return () => {
    window.removeEventListener(PET_SCALE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("resize", onStoreChange);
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
        notices.success("Nombre de la mascota guardado");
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
          <button type="submit" className="ui-btn ui-btn-primary text-sm">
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
  const stylesKey = useSyncExternalStore(subscribeStyles, petStylesSnapshot, defaultPetStylesSnapshot);
  const savedStyles = (JSON.parse(stylesKey) as Record<PetKind, SavedPetStyle[]>)[kind] ?? [];
  const [styleName, setStyleName] = useState("");
  const namesKey = useSyncExternalStore(subscribeNames, petNamesSnapshot, defaultPetNamesSnapshot);
  const names = JSON.parse(namesKey) as PetNames;
  const petName = names[kind] ?? readPetNames()[kind];
  const bowlLook = JSON.parse(
    useSyncExternalStore(subscribeBowl, bowlLookSnapshot, defaultBowlLookSnapshot),
  ) as BowlLook;
  const petScale = Number(useSyncExternalStore(subscribeScale, petScaleSnapshot, defaultPetScaleSnapshot)) || 0.84;
  const [bowlNameDraft, setBowlNameDraft] = useState<string | null>(null);
  const bowlNameValue = bowlNameDraft ?? bowlLook.name;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pet")
      .then((res) => {
        if (!res.ok) throw new Error("No se pudo cargar el estado de la mascota");
        return res.json();
      })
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

      <PetNameForm key={`name-${kind}`} kind={kind} petName={petName} />

      <PetPhotoImport kind={kind} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-72 w-80 items-end justify-center rounded-2xl bg-black/20">
            <PetMascot
              kind={kind}
              mood={status?.mood ?? "fed"}
              look={look}
              walking={status?.mood !== "dead"}
              fullness={status?.fullness ?? 0}
              bowlLook={bowlLook}
              preview
            />
          </div>
          <p className="max-w-80 text-center text-xs text-[var(--muted)]">Arrastrá para girar. Doble toque lo vuelve al frente.</p>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <ColorPicker
            label="Color de la mascota"
            value={look.fur}
            swatches={FUR_SWATCHES}
            onChange={(fur) => savePetLook(kind, { fur, coat: 2 })}
          />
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
                      onClick={() => savePetLook(kind, lookFromCatStyle(style.id))}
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
                      onClick={() => savePetLook(kind, lookFromDogBreed(breed.id))}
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
          {savedStyles.length ? (
            <div>
              <p className="mb-2 text-sm text-[var(--muted)]">Estilos guardados</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Estilos guardados">
                {savedStyles.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => savePetLook(kind, style.look)}
                    className="rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <form
            className="space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!styleName.trim()) return;
              savePetStyle(kind, styleName, look);
              setStyleName("");
              notices.success("Estilo guardado");
            }}
          >
            <label className="block text-sm text-[var(--muted)]">
              Guardar estos colores como un estilo
              <span className="mt-1 flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
                  value={styleName}
                  maxLength={24}
                  aria-label="Nombre del estilo"
                  placeholder="Nombre del estilo"
                  onChange={(event) => setStyleName(event.target.value)}
                />
                <button type="submit" className="ui-btn ui-btn-primary text-sm">
                  Guardar estilo
                </button>
              </span>
            </label>
          </form>
          <button
            type="button"
            className="ui-btn text-sm"
            onClick={() => {
              resetPetLooks();
              notices.success("Todos los estilos volvieron a los valores de fábrica");
            }}
          >
            Volver todo a los valores de fábrica
          </button>
        </div>
      </div>

      <PetZonePainter key={`paint-${kind}`} kind={kind} look={look} onChange={(patch) => savePetLook(kind, patch)} />

      <label className="block text-sm text-[var(--muted)]">
        Tamaño de la mascota
        <span className="mt-2 flex items-center gap-3">
          <input
            type="range"
            min={PET_SCALE_MIN}
            max={PET_SCALE_MAX}
            step={0.02}
            value={petScale}
            aria-label="Tamaño de la mascota"
            onChange={(event) => savePetScale(Number(event.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <span className="w-12 text-right text-[var(--ink)]">{Math.round(petScale * 100)}%</span>
        </span>
      </label>

      <div className="space-y-3 rounded-xl bg-black/15 p-3">
        <div>
          <p className="text-sm text-[var(--ink)]">Platito</p>
          <p className="text-xs text-[var(--muted)]">
            Giralo, cambiale el tamaño, escribí el nombre y decoralo con letras, emojis, corazones o dibujos.
          </p>
        </div>
        <BowlStudio look={{ ...bowlLook, name: bowlNameValue }} onChange={saveBowlLook} />
        <ColorPicker
          label="Color del platito"
          value={bowlLook.color}
          swatches={BOWL_SWATCHES}
          onChange={(color) => saveBowlLook({ color })}
        />
        <ColorPicker
          label="Color de las letras"
          value={bowlLook.letterColor}
          swatches={BOWL_SWATCHES}
          onChange={(letterColor) => saveBowlLook({ letterColor })}
        />
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            saveBowlLook({ name: bowlNameValue });
            setBowlNameDraft(null);
          }}
        >
          <label className="block text-sm text-[var(--muted)]">
            Nombre o letras del platito
            <span className="mt-1 flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
                value={bowlNameValue}
                maxLength={BOWL_NAME_MAX}
                aria-label="Nombre o letras del platito"
                onChange={(event) => setBowlNameDraft(event.target.value)}
              />
              <button type="submit" className="ui-btn ui-btn-primary text-sm">
                Escribir
              </button>
            </span>
          </label>
        </form>
      </div>

      <Switch
        checked={prefs.visible}
        onChange={(checked) => savePetPrefs({ visible: checked })}
        label="Mostrar mascota"
      />
      <Switch
        checked={prefs.minimized}
        disabled={!prefs.visible}
        onChange={(checked) => savePetPrefs({ minimized: checked })}
        label="Minimizar mascota"
      />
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
