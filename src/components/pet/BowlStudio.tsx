"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { disposeBowlObject, makePetBowl } from "@/components/pet/PetBowl";
import {
  BOWL_ART_HEIGHT,
  BOWL_ART_WIDTH,
  BOWL_BRUSH_SIZE,
  BOWL_EMOJIS,
  BOWL_STAMP_SIZE,
  loadBowlDrawing,
  paintBowlArt,
  stampEmoji,
  stampHeart,
  stampLetter,
  strokeBowlLine,
} from "@/lib/bowl-art";
import { BOWL_DRAWING_MAX, BOWL_SCALE_MAX, BOWL_SCALE_MIN, type BowlLook } from "@/lib/pet";

const TOOLS = [
  { id: "rotate", label: "Girar", hint: "Arrastrá para girar el platito." },
  { id: "draw", label: "Lápiz", hint: "Dibujá sobre el platito. Arrastrá por fuera para girarlo." },
  { id: "heart", label: "Corazón", hint: "Tocá el platito para pegar un corazón." },
  { id: "letter", label: "Letra", hint: "Elegí una letra y tocá el platito para estamparla." },
  { id: "emoji", label: "Emoji", hint: "Elegí un emoji y tocá el platito para pegarlo." },
  { id: "erase", label: "Goma", hint: "Pasá la goma sobre lo que quieras borrar." },
] as const;

type Tool = (typeof TOOLS)[number]["id"];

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

const LETTERS = [..."ABCDEFGHIJKLMNÑOPQRSTUVWXYZ"];

const CAMERA_DISTANCE = 0.35;
const CAMERA_TARGET_Y = 0.038;
const DEFAULT_PITCH = 0.3;
const PITCH_MIN = -0.35;
const PITCH_MAX = 1;

type Point = { x: number; y: number };

type View = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  art: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  bowl: THREE.Group | null;
  yaw: number;
  pitch: number;
};

type Gesture = { pointerId: number; mode: "orbit" | "paint"; x: number; y: number; last: Point | null };

function createArtCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = BOWL_ART_WIDTH;
  canvas.height = BOWL_ART_HEIGHT;
  return canvas;
}

function render(view: View) {
  view.camera.position.set(
    0,
    CAMERA_TARGET_Y + Math.sin(view.pitch) * CAMERA_DISTANCE,
    Math.cos(view.pitch) * CAMERA_DISTANCE,
  );
  view.camera.lookAt(0, CAMERA_TARGET_Y, 0);
  if (view.bowl) view.bowl.rotation.y = view.yaw;
  view.renderer.render(view.scene, view.camera);
}

function artMesh(view: View) {
  return view.bowl?.userData.artMesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
}

function repaint(view: View, look: BowlLook) {
  paintBowlArt(view.art, look, view.ink);
  const map = artMesh(view)?.material.map;
  if (map) map.needsUpdate = true;
  render(view);
}

/** Where the pointer touches the paintable wall, in art canvas pixels. */
function artPoint(view: View, event: React.PointerEvent<HTMLCanvasElement>): Point | null {
  if (!view.bowl) return null;
  const rect = event.currentTarget.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
    1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, view.camera);
  // Prefer the art wall even when kibble or the rim is closer along the ray.
  const mesh = artMesh(view);
  if (!mesh) return null;
  view.bowl.updateMatrixWorld(true);
  const hit =
    raycaster.intersectObject(mesh, false)[0] ??
    raycaster.intersectObject(view.bowl, true).find((entry) => entry.object === mesh);
  if (!hit?.uv) return null;
  return { x: hit.uv.x * BOWL_ART_WIDTH, y: (1 - hit.uv.y) * BOWL_ART_HEIGHT };
}

export function BowlStudio({ look, onChange }: { look: BowlLook; onChange: (patch: Partial<BowlLook>) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const lookRef = useRef(look);
  // The saved drawing already on the ink layer, so our own saves are not reloaded over newer strokes.
  const inkSourceRef = useRef<string | null>(null);
  const [tool, setTool] = useState<Tool>("rotate");
  const [paintColor, setPaintColor] = useState("#c4455a");
  const [letter, setLetter] = useState("A");
  const [emoji, setEmoji] = useState<string>(BOWL_EMOJIS[0]);
  const [tooBig, setTooBig] = useState(false);

  useEffect(() => {
    lookRef.current = look;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      canvas.dataset.failed = "1";
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.05, 4);
    scene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 1.3));
    const key = new THREE.DirectionalLight("#fff1dc", 2.1);
    key.position.set(0.4, 0.8, 0.5);
    scene.add(key);
    const view: View = {
      renderer,
      scene,
      camera,
      art: createArtCanvas(),
      ink: createArtCanvas(),
      bowl: null,
      yaw: 0,
      pitch: DEFAULT_PITCH,
    };
    viewRef.current = view;
    inkSourceRef.current = null;
    const observer = new ResizeObserver(() => {
      const width = canvas.clientWidth || 320;
      const height = canvas.clientHeight || 240;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      render(view);
    });
    observer.observe(canvas);
    const rebuildBowl = () => {
      if (view.bowl) {
        view.scene.remove(view.bowl);
        disposeBowlObject(view.bowl);
      }
      view.bowl = makePetBowl(true, lookRef.current, undefined, view.art);
      view.bowl.scale.setScalar(lookRef.current.scale);
      view.scene.add(view.bowl);
      repaint(view, lookRef.current);
    };
    rebuildBowl();
    return () => {
      viewRef.current = null;
      observer.disconnect();
      disposeBowlObject(scene);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (view.bowl) {
      view.scene.remove(view.bowl);
      disposeBowlObject(view.bowl);
    }
    view.bowl = makePetBowl(true, lookRef.current, undefined, view.art);
    view.bowl.scale.setScalar(lookRef.current.scale);
    view.scene.add(view.bowl);
    repaint(view, lookRef.current);
  }, [look.color]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    repaint(view, lookRef.current);
    void document.fonts?.ready.then(() => {
      if (viewRef.current === view) repaint(view, lookRef.current);
    });
  }, [look.name, look.letterColor]);

  useEffect(() => {
    const view = viewRef.current;
    const drawing = look.drawing;
    if (!view || drawing === inkSourceRef.current) return;
    let cancelled = false;
    void loadBowlDrawing(drawing).then((image) => {
      const ctx = view.ink.getContext("2d");
      if (cancelled || !ctx) return;
      ctx.clearRect(0, 0, view.ink.width, view.ink.height);
      // Drawings saved from the old, narrower strip stretch to wrap the bowl as they did before.
      if (image) ctx.drawImage(image, 0, 0, view.ink.width, view.ink.height);
      inkSourceRef.current = drawing;
      repaint(view, lookRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, [look.drawing]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view?.bowl) return;
    view.bowl.scale.setScalar(look.scale);
    render(view);
  }, [look.scale]);

  const rotate = (delta: number) => {
    const view = viewRef.current;
    if (!view) return;
    view.yaw += delta;
    render(view);
  };

  const faceFront = () => {
    const view = viewRef.current;
    if (!view) return;
    view.yaw = 0;
    view.pitch = DEFAULT_PITCH;
    render(view);
  };

  const commitDrawing = () => {
    const view = viewRef.current;
    if (!view) return;
    const drawing = view.ink.toDataURL("image/png");
    const oversized = drawing.length > BOWL_DRAWING_MAX;
    setTooBig(oversized);
    if (oversized) return;
    inkSourceRef.current = drawing;
    onChange({ drawing });
  };

  const clearDrawing = () => {
    const view = viewRef.current;
    const ctx = view?.ink.getContext("2d");
    if (!view || !ctx) return;
    ctx.clearRect(0, 0, view.ink.width, view.ink.height);
    repaint(view, look);
    inkSourceRef.current = "";
    setTooBig(false);
    onChange({ drawing: "" });
  };

  const brushTo = (view: View, from: Point, to: Point) => {
    const ctx = view.ink.getContext("2d");
    if (!ctx) return;
    const erase = tool === "erase";
    strokeBowlLine(ctx, from, to, {
      color: paintColor,
      width: erase ? BOWL_BRUSH_SIZE * 2.4 : BOWL_BRUSH_SIZE,
      erase,
    });
    repaint(view, look);
  };

  const stampAt = (view: View, point: Point) => {
    const ctx = view.ink.getContext("2d");
    if (!ctx) return;
    if (tool === "heart") stampHeart(ctx, point.x, point.y, BOWL_STAMP_SIZE, paintColor);
    else if (tool === "letter" && letter) stampLetter(ctx, point.x, point.y, BOWL_STAMP_SIZE * 1.15, letter, paintColor);
    else if (tool === "emoji") stampEmoji(ctx, point.x, point.y, BOWL_STAMP_SIZE, emoji);
    else return;
    repaint(view, look);
    commitDrawing();
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    if (!view || gestureRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const point = tool === "rotate" ? null : artPoint(view, event);
    if (point && tool !== "draw" && tool !== "erase") {
      stampAt(view, point);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = {
      pointerId: event.pointerId,
      mode: point ? "paint" : "orbit",
      x: event.clientX,
      y: event.clientY,
      last: point,
    };
    if (point) brushTo(view, point, point);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    if (!view) return;
    const gesture = gestureRef.current;
    if (!gesture) {
      event.currentTarget.style.cursor = tool !== "rotate" && artPoint(view, event) ? "crosshair" : "grab";
      return;
    }
    if (gesture.pointerId !== event.pointerId) return;
    if (gesture.mode === "orbit") {
      view.yaw += (event.clientX - gesture.x) * 0.012;
      view.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, view.pitch + (event.clientY - gesture.y) * 0.008));
      gesture.x = event.clientX;
      gesture.y = event.clientY;
      event.currentTarget.style.cursor = "grabbing";
      render(view);
      return;
    }
    const point = artPoint(view, event);
    // Leaving the wall lifts the pen, so coming back does not draw a line across.
    if (point) brushTo(view, gesture.last ?? point, point);
    gesture.last = point;
  };

  const endGesture = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    if (gesture.mode === "paint") commitDrawing();
  };

  const usesColor = tool === "draw" || tool === "heart" || tool === "letter";

  return (
    <div className="space-y-3">
      <div className="mx-auto w-full max-w-lg">
        <canvas
          ref={canvasRef}
          className="aspect-[4/3] w-full cursor-grab touch-none rounded-xl bg-black/20 ring-1 ring-white/10"
          role="img"
          aria-label={look.name ? `Platito 3D de ${look.name}` : "Platito 3D"}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
        />
        <div className="mt-2 flex justify-center gap-2" role="group" aria-label="Girar el platito">
          <Chip onClick={() => rotate(-Math.PI / 4)} label="Girar a la izquierda">
            ◀
          </Chip>
          <Chip onClick={faceFront}>Frente</Chip>
          <Chip onClick={() => rotate(Math.PI / 4)} label="Girar a la derecha">
            ▶
          </Chip>
        </div>
      </div>

      <label className="block text-sm text-[var(--muted)]">
        Tamaño del platito
        <span className="mt-2 flex items-center gap-3">
          <input
            type="range"
            min={BOWL_SCALE_MIN}
            max={BOWL_SCALE_MAX}
            step={0.05}
            value={look.scale}
            aria-label="Tamaño del platito"
            onChange={(event) => onChange({ scale: Number(event.target.value) })}
            className="w-full accent-[var(--accent)]"
          />
          <span className="w-12 text-right text-[var(--ink)]">{Math.round(look.scale * 100)}%</span>
        </span>
      </label>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Herramientas del platito">
        {TOOLS.map((option) => (
          <Chip key={option.id} selected={tool === option.id} onClick={() => setTool(option.id)}>
            {option.label}
          </Chip>
        ))}
        <Chip onClick={clearDrawing}>Borrar dibujo</Chip>
      </div>
      <p className="text-sm text-[var(--muted)]">{TOOLS.find((option) => option.id === tool)?.hint}</p>
      {tooBig ? (
        <p className="text-sm text-[var(--warn)]" role="alert">
          El dibujo quedó muy pesado y el último cambio no se guardó. Borrá un poco para seguir.
        </p>
      ) : null}

      {tool === "letter" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Elegir letra">
            {LETTERS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={letter === option}
                onClick={() => setLetter(option)}
                className={`h-8 w-8 rounded-lg text-sm ${
                  letter === option ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
            Otra letra o número
            <input
              value={letter}
              aria-label="Letra para estampar"
              onChange={(event) => {
                const typed = [...new Intl.Segmenter().segment(event.target.value.trim())].at(-1);
                setLetter(typed?.segment.toUpperCase() ?? "");
              }}
              className="h-9 w-14 rounded-lg border border-white/10 bg-black/20 text-center text-[var(--ink)]"
            />
          </label>
        </div>
      ) : null}

      {tool === "emoji" ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Elegir emoji">
          {BOWL_EMOJIS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={emoji === option}
              onClick={() => setEmoji(option)}
              className={`h-10 w-10 rounded-full text-xl ${
                emoji === option ? "bg-[var(--accent)]" : "bg-[var(--chip)]"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      ) : null}

      {usesColor ? (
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
      ) : null}
    </div>
  );
}

function Chip({
  selected,
  label,
  onClick,
  children,
}: {
  selected?: boolean;
  label?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm ${
        selected ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}
