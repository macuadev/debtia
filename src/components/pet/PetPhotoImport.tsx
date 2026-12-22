"use client";

import { useRef, useState } from "react";
import { analysisToLook, analyzePetPhoto, type PetPhotoAnalysis } from "@/lib/pet-photo";
import { getPetOption, savePetKind, savePetLook, type PetKind } from "@/lib/pet";

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

function isLikelyImage(file: File) {
  if (file.type.startsWith("image/")) return true;
  // Some phones leave MIME empty when picking from the gallery.
  return !file.type && IMAGE_EXT.test(file.name);
}

export function PetPhotoImport({ kind }: { kind: PetKind }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PetPhotoAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const resetInputs = () => {
    if (fileRef.current) fileRef.current.value = "";
    if (cameraRef.current) cameraRef.current.value = "";
  };

  const onPick = async (file: File | null) => {
    setError(null);
    setDone(null);
    setAnalysis(null);
    if (!file) {
      setPreview(null);
      return;
    }
    if (!isLikelyImage(file)) {
      setError("Elegí una foto (JPG, PNG, WEBP o similar).");
      resetInputs();
      return;
    }
    if (file.size > 8_000_000) {
      setError("La foto pesa demasiado. Probá con una de menos de 8 MB.");
      resetInputs();
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setBusy(true);
    try {
      const next = await analyzePetPhoto(file);
      setAnalysis(next);
    } catch (err) {
      setAnalysis(null);
      setError(err instanceof Error ? err.message : "No pude leer la foto.");
    } finally {
      setBusy(false);
      resetInputs();
    }
  };

  const apply = (targetKind: PetKind) => {
    if (!analysis) return;
    if (targetKind !== kind) savePetKind(targetKind);
    savePetLook(targetKind, analysisToLook(analysis, targetKind));
    const label = getPetOption(targetKind).label.toLowerCase();
    setDone(`Listo: tu ${label} 3D tomó los colores y la carita de la foto.`);
  };

  return (
    <div className="space-y-3 rounded-xl bg-black/15 p-3 ring-1 ring-white/10">
      <div>
        <p className="text-sm text-[var(--ink)]">Crear mascota desde una foto</p>
        <p className="text-xs text-[var(--muted)]">
          Elegí un archivo de tu galería o del dispositivo. Armamos el 3D con sus colores, el molde
          sugerido y su carita en la cabeza.
        </p>
      </div>

      {/* Sin capture: así el teléfono deja elegir foto local, no solo la cámara. */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
        aria-label="Elegir foto local de la mascota"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          void onPick(file);
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Tomar foto de la mascota"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          void onPick(file);
        }}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white disabled:opacity-60"
        >
          Elegir archivo
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => cameraRef.current?.click()}
          className="rounded-lg bg-[var(--chip)] px-3 py-2 text-sm text-[var(--ink)] disabled:opacity-60"
        >
          Tomar foto
        </button>
        {busy ? <span className="self-center text-sm text-[var(--muted)]">Leyendo colores…</span> : null}
      </div>

      {preview ? (
        <div className="flex flex-wrap items-start gap-4">
          <img
            src={preview}
            alt="Foto elegida de la mascota"
            className="h-28 w-28 rounded-2xl object-cover ring-1 ring-white/10"
          />
          {analysis ? (
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm text-[var(--ink)]">{analysis.summary}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--muted)]">Colores</span>
                {[analysis.fur, analysis.zones.back, analysis.zones.ears, analysis.zones.paws]
                  .filter(Boolean)
                  .map((color) => (
                    <span
                      key={color}
                      title={color}
                      className="h-7 w-7 rounded-full ring-2 ring-white/15"
                      style={{ background: color }}
                    />
                  ))}
                {analysis.face ? (
                  <img
                    src={analysis.face}
                    alt="Carita detectada"
                    className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15"
                  />
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => apply(kind)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white"
                >
                  Aplicar a {getPetOption(kind).label.toLowerCase()}
                </button>
                {analysis.suggestedKind !== kind ? (
                  <button
                    type="button"
                    onClick={() => apply(analysis.suggestedKind)}
                    className="rounded-lg bg-[var(--chip)] px-3 py-2 text-sm text-[var(--ink)]"
                  >
                    Usar como {getPetOption(analysis.suggestedKind).label.toLowerCase()}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-[var(--warn)]" role="alert">
          {error}
        </p>
      ) : null}
      {done ? (
        <p className="text-sm text-[var(--ok)]" role="status">
          {done}
        </p>
      ) : null}
    </div>
  );
}
