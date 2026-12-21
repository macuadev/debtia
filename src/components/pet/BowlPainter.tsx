"use client";

import { useEffect, useRef, useState } from "react";
import {
  BOWL_ART_HEIGHT,
  BOWL_ART_WIDTH,
  BOWL_BRUSH_SIZE,
  BOWL_HEART_SIZE,
  drawHeart,
  loadBowlDrawing,
  paintBowlEditor,
} from "@/lib/bowl-art";
import type { BowlLook } from "@/lib/pet";

type Tool = "draw" | "heart" | "erase";

const PAINT_SWATCHES = [
  { id: "bordo", label: "Bordó", value: "#8d4450" },
  { id: "rojo", label: "Rojo", value: "#c4455a" },
  { id: "rosa", label: "Rosa", value: "#e28aa0" },
  { id: "marron", label: "Marrón", value: "#6a3d28" },
  { id: "noche", label: "Noche", value: "#3d4654" },
  { id: "blanco", label: "Blanco", value: "#f7f4ef" },
  { id: "dorado", label: "Dorado", value: "#d4a24a" },
  { id: "celeste", label: "Celeste", value: "#4f8eae" },
] as const;

export function BowlPainter({
  look,
  onDrawingChange,
}: {
  look: BowlLook;
  onDrawingChange: (drawing: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const [tool, setTool] = useState<Tool>("draw");
  const [paintColor, setPaintColor] = useState("#c4455a");
  const lookRef = useRef(look);

  const redraw = () => {
    const canvas = canvasRef.current;
    const ink = inkRef.current;
    if (!canvas || !ink) return;
    paintBowlEditor(canvas, lookRef.current, ink);
  };

  useEffect(() => {
    lookRef.current = look;
    redraw();
    void document.fonts?.ready.then(() => redraw());
  }, [look, look.color, look.drawing, look.letterColor, look.name]);

  useEffect(() => {
    const ink = document.createElement("canvas");
    ink.width = BOWL_ART_WIDTH;
    ink.height = BOWL_ART_HEIGHT;
    inkRef.current = ink;
    let cancelled = false;
    void loadBowlDrawing(look.drawing).then((image) => {
      if (cancelled || !inkRef.current) return;
      const ctx = inkRef.current.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, inkRef.current.width, inkRef.current.height);
      if (image) ctx.drawImage(image, 0, 0);
      redraw();
    });
    return () => {
      cancelled = true;
    };
  }, [look.drawing]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * BOWL_ART_WIDTH,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * BOWL_ART_HEIGHT,
    };
  };

  const strokeTo = (point: { x: number; y: number }) => {
    const ink = inkRef.current;
    const ctx = ink?.getContext("2d");
    if (!ink || !ctx) return;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = tool === "erase" ? BOWL_BRUSH_SIZE * 1.8 : BOWL_BRUSH_SIZE;
    ctx.globalCompositeOperation = tool === "erase" ? "destination-out" : "source-over";
    ctx.strokeStyle = paintColor;
    ctx.beginPath();
    const from = lastPoint.current ?? point;
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPoint.current = point;
    redraw();
  };

  const commitDrawing = () => {
    const ink = inkRef.current;
    if (!ink) return;
    onDrawingChange(ink.toDataURL("image/png"));
  };

  const clearDrawing = () => {
    const ink = inkRef.current;
    const ctx = ink?.getContext("2d");
    if (!ink || !ctx) return;
    ctx.clearRect(0, 0, ink.width, ink.height);
    redraw();
    onDrawingChange("");
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--muted)]">
        Dibujá en la franja: es el costado del platito. El nombre queda pintado al frente.
      </p>
      <canvas
        ref={canvasRef}
        width={BOWL_ART_WIDTH}
        height={BOWL_ART_HEIGHT}
        className="aspect-[8/3] w-full max-w-xl touch-none rounded-xl ring-1 ring-white/15"
        aria-label="Lienzo para dibujar el platito"
        onPointerDown={(event) => {
          const point = pointFromEvent(event);
          if (!point) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (tool === "heart") {
            const ctx = inkRef.current?.getContext("2d");
            if (ctx) {
              drawHeart(ctx, point.x, point.y, BOWL_HEART_SIZE, paintColor);
              redraw();
              commitDrawing();
            }
            return;
          }
          drawingRef.current = true;
          lastPoint.current = point;
          strokeTo(point);
        }}
        onPointerMove={(event) => {
          if (!drawingRef.current || tool === "heart") return;
          const point = pointFromEvent(event);
          if (point) strokeTo(point);
        }}
        onPointerUp={() => {
          if (!drawingRef.current) return;
          drawingRef.current = false;
          lastPoint.current = null;
          commitDrawing();
        }}
        onPointerCancel={() => {
          if (!drawingRef.current) return;
          drawingRef.current = false;
          lastPoint.current = null;
          commitDrawing();
        }}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Herramientas del platito">
        {(
          [
            { id: "draw", label: "Lápiz" },
            { id: "heart", label: "Corazón" },
            { id: "erase", label: "Goma" },
          ] as const
        ).map((option) => {
          const selected = tool === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setTool(option.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
              }`}
            >
              {option.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={clearDrawing}
          className="rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
        >
          Borrar dibujo
        </button>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--muted)]">Color del dibujo</p>
          <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
            Personalizado
            <input
              type="color"
              value={paintColor}
              aria-label="Color del dibujo personalizado"
              onChange={(event) => setPaintColor(event.target.value)}
              className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Color del dibujo">
          {PAINT_SWATCHES.map((swatch) => {
            const selected = swatch.value.toLowerCase() === paintColor.toLowerCase();
            return (
              <button
                key={swatch.id}
                type="button"
                aria-pressed={selected}
                aria-label={swatch.label}
                title={swatch.label}
                onClick={() => setPaintColor(swatch.value)}
                className={`h-8 w-8 rounded-full ring-2 ${selected ? "ring-[var(--ok)]" : "ring-white/15"}`}
                style={{ background: swatch.value }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
