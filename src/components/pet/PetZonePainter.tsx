"use client";

import { useEffect, useRef, useState } from "react";
import { PetDetailStudio } from "@/components/pet/PetDetailStudio";
import { BOWL_HEART_SIZE, drawHeart, loadBowlDrawing } from "@/lib/bowl-art";
import { FUR_SWATCHES, PET_DRAWING_MAX, PET_ZONES, type PetKind, type PetLook, type PetZone } from "@/lib/pet";
import { notices } from "@/lib/notify";

const ART_WIDTH = 384;
const ART_HEIGHT = 288;
const BRUSH_SIZE = 14;

type Tool = "draw" | "heart" | "erase";

const TOOLS = [
  { id: "draw", label: "Lápiz" },
  { id: "heart", label: "Corazón" },
  { id: "erase", label: "Goma" },
] as const;

const INK_SWATCHES = [
  { id: "rojo", label: "Rojo", value: "#c4455a" },
  { id: "rosa", label: "Rosa", value: "#e28aa0" },
  { id: "dorado", label: "Dorado", value: "#f0b92e" },
  { id: "verde", label: "Verde", value: "#4f9d69" },
  { id: "celeste", label: "Celeste", value: "#4f8eae" },
  { id: "violeta", label: "Violeta", value: "#8057b0" },
  { id: "blanco", label: "Blanco", value: "#f7f4ef" },
  { id: "negro", label: "Negro", value: "#24211f" },
] as const;

function paintEditor(canvas: HTMLCanvasElement, fill: string, ink: CanvasImageSource) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(ink, 0, 0);
  ctx.save();
  ctx.strokeStyle = "rgba(20, 14, 10, 0.4)";
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(20, 14, 10, 0.6)";
  ctx.fillStyle = "#fff8ee";
  ctx.setLineDash([]);
  const label = (text: string, x: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    ctx.strokeText(text, x, canvas.height / 2 - 8);
    ctx.fillText(text, x, canvas.height / 2 - 8);
  };
  label("← Cola", 10, "left");
  label("Cabeza →", canvas.width - 10, "right");
  ctx.restore();
}

export function PetZonePainter({
  kind = "cat",
  look,
  onChange,
}: {
  kind?: PetKind;
  look: PetLook;
  onChange: (patch: Partial<PetLook>) => void;
}) {
  const [mode, setMode] = useState<"pattern" | "detail">("pattern");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<Tool>("draw");
  const [paintColor, setPaintColor] = useState("#c4455a");
  const [tooBig, setTooBig] = useState(false);
  const [part, setPart] = useState<PetZone | null>(null);

  useEffect(() => {
    if (tooBig) notices.warning("El dibujo es demasiado grande para guardarlo. Borrá una parte.");
  }, [tooBig]);
  const drawing = look.drawing ?? "";
  const fill = look.zones?.back ?? look.fur;
  const fillRef = useRef(fill);

  const redraw = () => {
    if (canvasRef.current && inkRef.current) paintEditor(canvasRef.current, fillRef.current, inkRef.current);
  };

  useEffect(() => {
    fillRef.current = fill;
    redraw();
  }, [fill]);

  useEffect(() => {
    if (!inkRef.current) {
      inkRef.current = document.createElement("canvas");
      inkRef.current.width = ART_WIDTH;
      inkRef.current.height = ART_HEIGHT;
    }
    let cancelled = false;
    void loadBowlDrawing(drawing).then((image) => {
      const ctx = inkRef.current?.getContext("2d");
      if (cancelled || !ctx) return;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
      if (image) ctx.drawImage(image, 0, 0, ART_WIDTH, ART_HEIGHT);
      redraw();
    });
    return () => {
      cancelled = true;
    };
  }, [drawing]);

  const setZone = (zone: PetZone, color: string | undefined) => {
    onChange({ zones: { ...look.zones, [zone]: color } });
  };

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * ART_WIDTH,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * ART_HEIGHT,
    };
  };

  const strokeTo = (point: { x: number; y: number }) => {
    const ctx = inkRef.current?.getContext("2d");
    if (!ctx) return;
    const from = lastPoint.current ?? point;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = tool === "erase" ? BRUSH_SIZE * 2 : BRUSH_SIZE;
    ctx.globalCompositeOperation = tool === "erase" ? "destination-out" : "source-over";
    ctx.strokeStyle = paintColor;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPoint.current = point;
    redraw();
  };

  const commit = () => {
    const ink = inkRef.current;
    if (!ink) return;
    const next = ink.toDataURL("image/png");
    const oversized = next.length > PET_DRAWING_MAX;
    setTooBig(oversized);
    if (!oversized) onChange({ drawing: next });
  };

  const endStroke = () => {
    if (!lastPoint.current) return;
    lastPoint.current = null;
    commit();
  };

  const clearDrawing = () => {
    inkRef.current?.getContext("2d")?.clearRect(0, 0, ART_WIDTH, ART_HEIGHT);
    redraw();
    setTooBig(false);
    onChange({ drawing: "" });
  };

  return (
    <div className="space-y-3 rounded-xl bg-black/15 p-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Modo de pintura de la mascota">
        <button
          type="button"
          aria-pressed={mode === "pattern"}
          onClick={() => setMode("pattern")}
          className={`rounded-full px-3 py-1.5 text-sm ${
            mode === "pattern" ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
          }`}
        >
          Manchas en cola y cabeza
        </button>
        <button
          type="button"
          aria-pressed={mode === "detail"}
          onClick={() => setMode("detail")}
          className={`rounded-full px-3 py-1.5 text-sm ${
            mode === "detail" ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
          }`}
        >
          Detalle del cuerpo
        </button>
      </div>

      {mode === "detail" ? <PetDetailStudio kind={kind} look={look} onChange={onChange} /> : null}

      <div className={mode === "pattern" ? "space-y-3" : "hidden"}>
      <div>
        <p className="text-sm text-[var(--ink)]">Zonas del cuerpo</p>
        <p className="text-xs text-[var(--muted)]">Elegí una parte y después el color. También podés dibujarle el lomo.</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Partes del cuerpo">
        {PET_ZONES.map((zone) => {
          const selected = part === zone.id;
          return (
            <button
              key={zone.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setPart(zone.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
              }`}
            >
              {zone.label}
            </button>
          );
        })}
      </div>

      {part ? (
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm text-[var(--muted)]">Color de {PET_ZONES.find((zone) => zone.id === part)?.label}</p>
            <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
              Personalizado
              <input
                type="color"
                value={look.zones?.[part] ?? look.fur}
                aria-label={`${PET_ZONES.find((zone) => zone.id === part)?.label} personalizado`}
                onChange={(event) => setZone(part, event.target.value)}
                className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Color de ${PET_ZONES.find((zone) => zone.id === part)?.label}`}>
            <button
              type="button"
              aria-pressed={!look.zones?.[part]}
              onClick={() => setZone(part, undefined)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                look.zones?.[part] ? "bg-[var(--chip)] text-[var(--ink)]" : "bg-[var(--accent)] text-white"
              }`}
            >
              Usar pelaje
            </button>
            {FUR_SWATCHES.map((swatch) => {
              const selected = swatch.value === look.zones?.[part];
              return (
                <button
                  key={swatch.id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={swatch.label}
                  title={swatch.label}
                  onClick={() => setZone(part, swatch.value)}
                  className={`h-8 w-8 rounded-full ring-2 ${selected ? "ring-[var(--ok)]" : "ring-white/15"}`}
                  style={{ background: swatch.value }}
                />
              );
            })}
          </div>
        </div>
      ) : null}

      <p className="text-sm text-[var(--muted)]">
        Dibujo en el lomo, visto desde arriba. La línea punteada es la columna y la mitad de abajo es el costado que se ve
        cuando mira a la derecha.
      </p>
      <canvas
        ref={canvasRef}
        width={ART_WIDTH}
        height={ART_HEIGHT}
        className="aspect-[4/3] w-full max-w-md touch-none rounded-xl ring-1 ring-white/15"
        aria-label="Lienzo para dibujar el lomo de la mascota"
        onPointerDown={(event) => {
          if (event.button !== 0 && event.pointerType === "mouse") return;
          const point = pointFromEvent(event);
          event.currentTarget.setPointerCapture(event.pointerId);
          if (tool === "heart") {
            const ctx = inkRef.current?.getContext("2d");
            if (!ctx) return;
            ctx.globalCompositeOperation = "source-over";
            drawHeart(ctx, point.x, point.y, BOWL_HEART_SIZE * 1.5, paintColor);
            redraw();
            commit();
            return;
          }
          lastPoint.current = point;
          strokeTo(point);
        }}
        onPointerMove={(event) => {
          if (lastPoint.current) strokeTo(pointFromEvent(event));
        }}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Herramientas del lomo">
        {TOOLS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={tool === option.id}
            onClick={() => setTool(option.id)}
            className={`rounded-full px-3 py-1.5 text-sm ${
              tool === option.id ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
            }`}
          >
            {option.label}
          </button>
        ))}
        <button
          type="button"
          onClick={clearDrawing}
          className="rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
        >
          Borrar dibujo del lomo
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Color del dibujo del lomo">
        {INK_SWATCHES.map((swatch) => (
          <button
            key={swatch.id}
            type="button"
            aria-pressed={swatch.value === paintColor}
            aria-label={swatch.label}
            title={swatch.label}
            onClick={() => setPaintColor(swatch.value)}
            className={`h-8 w-8 rounded-full ring-2 ${swatch.value === paintColor ? "ring-[var(--ok)]" : "ring-white/15"}`}
            style={{ background: swatch.value }}
          />
        ))}
        <input
          type="color"
          value={paintColor}
          aria-label="Color del dibujo del lomo personalizado"
          onChange={(event) => setPaintColor(event.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
        />
      </div>
      </div>
    </div>
  );
}
