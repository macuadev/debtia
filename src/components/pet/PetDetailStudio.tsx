"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { acceleratedRaycast, MeshBVH } from "three-mesh-bvh";
import { createPetZones, type PetZoneLayer } from "@/components/pet/pet-zones";
import {
  PET_DETAIL_BRUSH,
  connectDetailStroke,
  createDetailCanvas,
  fillDetail,
  loadDetailImage,
  uvToDetailPoint,
  type DetailPoint,
} from "@/lib/pet-detail";
import { setPetDetailStudioOpen } from "@/lib/pet-detail-session";
import { notices } from "@/lib/notify";
import {
  DEFAULT_PET_LOOKS,
  FUR_SWATCHES,
  PET_DETAIL_MAX,
  dogModel,
  dogScale,
  type DogBreed,
  type PetKind,
  type PetLook,
} from "@/lib/pet";

const PAINT_SWATCHES = [
  ...FUR_SWATCHES,
  { id: "rosa", label: "Rosa", value: "#e28aa0" },
  { id: "rojo", label: "Rojo", value: "#c4455a" },
] as const;

const DIST_MIN = 0.16;
const DIST_MAX = 2.4;
const BRUSH_MIN = 4;
const BRUSH_MAX = 320;

type Mode = "hand" | "paint" | "erase";
type Sheet = "none" | "tools" | "colors";

type View = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Object3D | null;
  zones: PetZoneLayer;
  paint: HTMLCanvasElement;
  paintCtx: CanvasRenderingContext2D | null;
  canvasRect: DOMRect | null;
  texture: THREE.CanvasTexture;
  meshes: THREE.Mesh[];
  pickMeshes: THREE.Mesh[];
  raycaster: THREE.Raycaster;
  pointer: THREE.Vector2;
  target: THREE.Vector3;
  yaw: number;
  pitch: number;
  distance: number;
};

type PointerTrack = { x: number; y: number };

type Stroke = {
  pointerId: number;
  last: DetailPoint | null;
  x: number;
  y: number;
};

function modelUrl(kind: PetKind, breed: DogBreed) {
  if (kind === "dog") return `/pets/models/dog-${dogModel(breed)}.glb`;
  if (kind === "bunny") return "/pets/models/rabbit.glb";
  return "/pets/models/cat.glb";
}

function applyCamera(view: View) {
  const { camera, target, yaw, pitch, distance } = view;
  camera.position.set(
    target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    target.y + Math.sin(pitch) * distance,
    target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}

function render(view: View) {
  applyCamera(view);
  view.renderer.render(view.scene, view.camera);
}

function paintMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry?.getAttribute("uv")) meshes.push(mesh);
  });
  return meshes;
}

function hitPoint(view: View, canvas: HTMLCanvasElement, clientX: number, clientY: number): DetailPoint | null {
  if (!view.root || view.pickMeshes.length === 0) return null;
  const rect = view.canvasRect ?? canvas.getBoundingClientRect();
  view.canvasRect = rect;
  view.pointer.set(
    ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
    1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2,
  );
  view.raycaster.setFromCamera(view.pointer, view.camera);
  const hit = view.raycaster.intersectObjects(view.pickMeshes, false)[0];
  if (!hit?.uv) return null;
  return uvToDetailPoint(hit.uv);
}

/** Bake the posed skin once and index it. Live skinned picking re-skins ~63k triangles on every sample. */
function bakePickMeshes(meshes: THREE.Mesh[]) {
  const vertex = new THREE.Vector3();
  return meshes.map((mesh) => {
    const skinned = mesh as THREE.SkinnedMesh;
    mesh.updateMatrixWorld(true);
    const geometry = mesh.geometry.clone();
    if (skinned.isSkinnedMesh) {
      skinned.skeleton.update();
      const position = geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) {
        skinned.getVertexPosition(i, vertex);
        position.setXYZ(i, vertex.x, vertex.y, vertex.z);
      }
      position.needsUpdate = true;
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.boundsTree = new MeshBVH(geometry);
    const pick = new THREE.Mesh(geometry, mesh.material);
    pick.raycast = acceleratedRaycast;
    pick.matrixAutoUpdate = false;
    pick.matrixWorld.copy(mesh.matrixWorld);
    return pick;
  });
}

function syncTexture(view: View) {
  view.texture.needsUpdate = true;
  view.zones.previewDetail(view.paint);
  render(view);
}

function frameModel(root: THREE.Object3D) {
  root.position.set(0, 0, 0);
  root.scale.setScalar(1);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const height = Math.max(box.getSize(new THREE.Vector3()).y, 0.001);
  root.scale.setScalar(0.86 / height);
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  const center = fitted.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= fitted.min.y;
  root.updateMatrixWorld(true);
}

function tintModel(root: THREE.Object3D, look: PetLook, kind: PetKind, zones: PetZoneLayer) {
  const tint = look.fur || DEFAULT_PET_LOOKS[kind].fur;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const painted = source.map((material) => {
      const std = (material as THREE.MeshStandardMaterial).clone();
      if (std.color) std.color.set(tint);
      zones.apply(mesh, std);
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? painted : painted[0];
  });
}

function pinchDistance(points: PointerTrack[]) {
  if (points.length < 2) return 0;
  return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
}

function pinchCenter(points: PointerTrack[]) {
  return {
    x: (points[0].x + points[1].x) / 2,
    y: (points[0].y + points[1].y) / 2,
  };
}

export function PetDetailStudio({
  kind,
  look,
  onChange,
}: {
  kind: PetKind;
  look: PetLook;
  onChange: (patch: Partial<PetLook>) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<View | null>(null);
  const lookRef = useRef(look);
  const modeRef = useRef<Mode>("hand");
  const colorRef = useRef(look.fur || "#c4844c");
  const brushRef = useRef(PET_DETAIL_BRUSH);
  const pointersRef = useRef(new Map<number, PointerTrack>());
  const strokeRef = useRef<Stroke | null>(null);
  const pinchRef = useRef({ distance: 0, x: 0, y: 0 });
  const paintFrame = useRef(0);
  const onChangeRef = useRef(onChange);
  const [fullscreen, setFullscreen] = useState(false);
  const [mode, setMode] = useState<Mode>("hand");
  const [sheet, setSheet] = useState<Sheet>("tools");
  const [paintColor, setPaintColor] = useState(look.fur || "#c4844c");
  const [brush, setBrush] = useState(PET_DETAIL_BRUSH);
  const [tooBig, setTooBig] = useState(false);

  useEffect(() => {
    if (tooBig) notices.warning("El detalle quedó muy pesado y el último cambio no se guardó. Borrá un poco para seguir.");
  }, [tooBig]);

  useEffect(() => {
    lookRef.current = look;
    modeRef.current = mode;
    colorRef.current = paintColor;
    brushRef.current = brush;
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!fullscreen) return;
    setPetDetailStudioOpen(true);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      setPetDetailStudioOpen(false);
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  useLayoutEffect(() => {
    if (!fullscreen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      canvas.dataset.failed = "1";
      return;
    }
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 20);
    scene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 1.35));
    const key = new THREE.DirectionalLight("#fff1dc", 2.2);
    key.position.set(0.6, 1.2, 0.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight("#d7e4ff", 0.4);
    fill.position.set(-0.8, 0.6, -0.4);
    scene.add(fill);

    const paint = createDetailCanvas();
    const texture = new THREE.CanvasTexture(paint);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    const zones = createPetZones();
    const view: View = {
      renderer,
      scene,
      camera,
      root: null,
      zones,
      paint,
      paintCtx: paint.getContext("2d", { willReadFrequently: false }),
      canvasRect: null,
      texture,
      meshes: [],
      pickMeshes: [],
      raycaster: Object.assign(new THREE.Raycaster(), { firstHitOnly: true }),
      pointer: new THREE.Vector2(),
      target: new THREE.Vector3(0, 0.38, 0),
      yaw: 0.55,
      pitch: 0.12,
      distance: 1.85,
    };
    viewRef.current = view;

    const observer = new ResizeObserver(() => {
      const width = canvas.clientWidth || 320;
      const height = canvas.clientHeight || 240;
      if (width < 2 || height < 2) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      view.canvasRect = null;
      render(view);
    });
    observer.observe(canvas);

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.load(modelUrl(kind, lookRef.current.dogBreed), (gltf) => {
      if (cancelled || viewRef.current !== view) return;
      const root = gltf.scene;
      frameModel(root);
      if (kind === "dog") root.scale.multiplyScalar(dogScale(lookRef.current.dogBreed));
      tintModel(root, lookRef.current, kind, zones);
      zones.update(lookRef.current, false);
      zones.previewDetail(paint);
      scene.add(root);
      view.root = root;
      view.meshes = paintMeshes(root);
      view.pickMeshes = bakePickMeshes(view.meshes);
      const box = new THREE.Box3().setFromObject(root);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      view.target.copy(sphere.center);
      view.yaw = 0.35;
      view.pitch = 0.08;
      view.distance = THREE.MathUtils.clamp(sphere.radius * 5.6, 1.8, DIST_MAX);
      const drawing = lookRef.current.detail ?? "";
      void loadDetailImage(drawing).then((image) => {
        if (cancelled || viewRef.current !== view) return;
        const ctx = paint.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, paint.width, paint.height);
        if (image) ctx.drawImage(image, 0, 0, paint.width, paint.height);
        zones.previewDetail(paint);
        syncTexture(view);
      });
      render(view);
    });

    zones.update(lookRef.current, false);
    render(view);

    return () => {
      cancelled = true;
      if (viewRef.current === view) viewRef.current = null;
      if (paintFrame.current) window.cancelAnimationFrame(paintFrame.current);
      paintFrame.current = 0;
      observer.disconnect();
      for (const mesh of view.pickMeshes) {
        mesh.geometry.boundsTree = undefined;
        mesh.geometry.dispose();
      }
      zones.dispose();
      texture.dispose();
      renderer.dispose();
    };
  }, [fullscreen, kind]);

  const flushPaint = () => {
    paintFrame.current = 0;
    const view = viewRef.current;
    if (!view || view.paint.dataset.dirty !== "1") return;
    syncTexture(view);
  };

  const schedulePaint = () => {
    if (paintFrame.current) return;
    paintFrame.current = window.requestAnimationFrame(flushPaint);
  };

  const paintTo = (point: DetailPoint | null) => {
    const view = viewRef.current;
    const stroke = strokeRef.current;
    if (!view || !stroke) return;
    if (!point) {
      stroke.last = null;
      return;
    }
    const ctx = view.paintCtx;
    if (!ctx) return;
    const erase = modeRef.current === "erase";
    connectDetailStroke(ctx, stroke.last, point, {
      color: colorRef.current,
      size: erase ? brushRef.current * 1.6 : brushRef.current,
      erase,
    });
    stroke.last = point;
    view.paint.dataset.dirty = "1";
    schedulePaint();
  };

  const fillBody = () => {
    const view = viewRef.current;
    if (!view) return;
    const ctx = view.paint.getContext("2d");
    if (!ctx) return;
    fillDetail(ctx, colorRef.current);
    view.paint.dataset.dirty = "1";
    setTooBig(false);
    syncTexture(view);
    setMode("paint");
    setSheet("none");
  };

  const saveDetail = () => {
    const view = viewRef.current;
    if (!view) return;
    const ctx = view.paint.getContext("2d");
    if (!ctx) return;
    const pixels = ctx.getImageData(0, 0, view.paint.width, view.paint.height).data;
    let ink = false;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > 8) {
        ink = true;
        break;
      }
    }
    if (!ink) {
      onChangeRef.current({ detail: "" });
      view.paint.dataset.dirty = "0";
      return;
    }
    const next = view.paint.toDataURL("image/png");
    const oversized = next.length > PET_DETAIL_MAX;
    setTooBig(oversized);
    if (oversized) return;
    onChangeRef.current({ detail: next });
    view.paint.dataset.dirty = "0";
  };

  const orbitBy = (dx: number, dy: number) => {
    const view = viewRef.current;
    if (!view) return;
    view.yaw -= dx * 0.01;
    view.pitch = THREE.MathUtils.clamp(view.pitch + dy * 0.01, -1.15, 1.2);
    render(view);
  };

  const zoomBy = (factor: number) => {
    const view = viewRef.current;
    if (!view) return;
    view.distance = THREE.MathUtils.clamp(view.distance * factor, DIST_MIN, DIST_MAX);
    render(view);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const view = viewRef.current;
    if (!view) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    view.canvasRect = canvas.getBoundingClientRect();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers reject capture if the pointer already ended.
    }
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size >= 2) {
      if (strokeRef.current) {
        strokeRef.current = null;
        const viewNow = viewRef.current;
        if (viewNow?.paint.dataset.dirty === "1") syncTexture(viewNow);
      }
      const points = [...pointersRef.current.values()];
      const center = pinchCenter(points);
      pinchRef.current = { distance: pinchDistance(points), x: center.x, y: center.y };
      return;
    }
    if (modeRef.current === "hand") return;
    const point = hitPoint(view, canvas, event.clientX, event.clientY);
    strokeRef.current = {
      pointerId: event.pointerId,
      last: null,
      x: event.clientX,
      y: event.clientY,
    };
    if (point) paintTo(point);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    const tracked = pointersRef.current.get(event.pointerId);
    if (!view || !tracked) return;
    const previous = { x: tracked.x, y: tracked.y };
    tracked.x = event.clientX;
    tracked.y = event.clientY;

    if (pointersRef.current.size >= 2) {
      const points = [...pointersRef.current.values()].slice(0, 2);
      const center = pinchCenter(points);
      const distance = pinchDistance(points);
      if (pinchRef.current.distance > 0 && distance > 0) {
        zoomBy(pinchRef.current.distance / distance);
      }
      orbitBy(center.x - pinchRef.current.x, center.y - pinchRef.current.y);
      pinchRef.current = { distance, x: center.x, y: center.y };
      return;
    }

    if (modeRef.current === "hand") {
      orbitBy(event.clientX - previous.x, event.clientY - previous.y);
      return;
    }

    const stroke = strokeRef.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return;
    const canvas = event.currentTarget;
    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const samples = coalesced.length > 0 ? coalesced : [event.nativeEvent];
    for (const sample of samples) {
      const dist = Math.hypot(sample.clientX - stroke.x, sample.clientY - stroke.y);
      const steps = Math.max(1, Math.ceil(dist / 6));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        paintTo(
          hitPoint(
            view,
            canvas,
            stroke.x + (sample.clientX - stroke.x) * t,
            stroke.y + (sample.clientY - stroke.y) * t,
          ),
        );
      }
      stroke.x = sample.clientX;
      stroke.y = sample.clientY;
    }
  };

  const endPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current.distance = 0;
    const stroke = strokeRef.current;
    if (!stroke || stroke.pointerId !== event.pointerId) return;
    strokeRef.current = null;
    if (paintFrame.current) {
      window.cancelAnimationFrame(paintFrame.current);
      paintFrame.current = 0;
    }
    const view = viewRef.current;
    if (view?.paint.dataset.dirty === "1") syncTexture(view);
  };

  const chooseColor = (color: string) => {
    setPaintColor(color);
    setMode("paint");
    setSheet("none");
  };

  if (!fullscreen) {
    return (
      <button
        type="button"
        onClick={() => {
          setMode("hand");
          setSheet("tools");
          setFullscreen(true);
        }}
        className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white"
      >
        Abrir detalle del cuerpo
      </button>
    );
  }

  const shell = (
    <div
      className="fixed inset-0 z-[90] bg-[var(--background)]"
      role="dialog"
      aria-modal="true"
      aria-label="Detalle del cuerpo"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        aria-label="Gatito 3D para pintar en detalle"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onWheel={(event) => {
          event.preventDefault();
          zoomBy(event.deltaY > 0 ? 1.08 : 0.92);
        }}
        onContextMenu={(event) => event.preventDefault()}
      />

      <div className="absolute right-3 top-3 flex gap-2">
        <button
          type="button"
          onClick={saveDetail}
          aria-label="Guardar detalle"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-white"
        >
          <SaveIcon />
        </button>
        <button
          type="button"
          onClick={() => setFullscreen(false)}
          aria-label="Cerrar detalle del cuerpo"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--panel)]/90 text-[var(--ink)] ring-1 ring-white/10"
        >
          <CloseIcon />
        </button>
      </div>

      {sheet === "none" ? (
        <button
          type="button"
          onClick={() => setSheet("tools")}
          aria-label="Abrir opciones de pintura"
          className="absolute bottom-16 right-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--panel)]/90 text-[var(--ink)] ring-1 ring-white/10"
        >
          <MenuIcon />
        </button>
      ) : null}

      {sheet === "tools" ? (
        <div className="absolute inset-x-3 bottom-16 space-y-3 rounded-2xl bg-[var(--panel)]/95 p-3 ring-1 ring-white/10">
          <div className="flex flex-wrap gap-2">
            <IconButton
              label="Mover el gato"
              pressed={mode === "hand"}
              onClick={() => {
                setMode("hand");
                setSheet("none");
              }}
            >
              <HandIcon />
            </IconButton>
            <IconButton
              label="Pintar"
              pressed={mode === "paint"}
              onClick={() => {
                setMode("paint");
                setSheet("colors");
              }}
            >
              <BrushIcon />
            </IconButton>
            <IconButton
              label="Borrar"
              pressed={mode === "erase"}
              onClick={() => {
                setMode("erase");
                setSheet("none");
              }}
            >
              <EraseIcon />
            </IconButton>
            <IconButton label="Pintar todo el cuerpo" onClick={fillBody}>
              <FillIcon />
            </IconButton>
          </div>
          <div className="flex items-center gap-3">
            <BrushIcon small />
            <input
              type="range"
              min={BRUSH_MIN}
              max={BRUSH_MAX}
              step={1}
              value={brush}
              aria-label="Tamaño del pincel"
              onChange={(event) => setBrush(Number(event.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <span
              aria-hidden
              className="rounded-full bg-[var(--ink)]"
              style={{
                width: Math.min(28, Math.max(8, brush / 8)),
                height: Math.min(28, Math.max(8, brush / 8)),
              }}
            />
          </div>
        </div>
      ) : null}

      {sheet === "colors" ? (
        <div className="absolute inset-x-3 bottom-16 rounded-2xl bg-[var(--panel)]/95 p-3 ring-1 ring-white/10">
          <div className="mb-2 flex items-center justify-end">
            <input
              type="color"
              value={paintColor}
              aria-label="Color personalizado"
              onChange={(event) => chooseColor(event.target.value)}
              className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Colores">
            {PAINT_SWATCHES.map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                aria-label={swatch.label}
                title={swatch.label}
                onClick={() => chooseColor(swatch.value)}
                className="h-9 w-9 rounded-full ring-2 ring-white/15"
                style={{ background: swatch.value }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  return typeof document !== "undefined" ? createPortal(shell, document.body) : shell;
}

function IconButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center rounded-full ${
        pressed ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
      }`}
    >
      {children}
    </button>
  );
}

function iconClass(small?: boolean) {
  return small ? "h-4 w-4" : "h-5 w-5";
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 7h14M5 12h14M5 17h14" />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M6 4h9l3 3v13H6z" />
      <path d="M9 4v5h6" />
      <path d="M9 20v-6h6v6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function HandIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M8 11V6.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 10.5V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 11V7a1.5 1.5 0 0 1 3 0v6.5" />
      <path d="M8 11v1.2L6.4 10.6a1.4 1.4 0 0 0-2 2L8 18.5A5 5 0 0 0 12.6 21H15a4 4 0 0 0 4-4v-3.5" />
    </svg>
  );
}

function BrushIcon({ small }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={iconClass(small)} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M14 4l6 6-8.5 8.5a3 3 0 0 1-4.2-4.2z" />
      <path d="M12.5 5.5l6 6" />
    </svg>
  );
}

function EraseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M4 15l7-7 6 6-4 4H8z" />
      <path d="M14 20h6" />
    </svg>
  );
}

function FillIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M5 13l7-7 6 6-7 7z" />
      <path d="M16 16c1.4 1.6 1.4 3.2 0 4.2" />
    </svg>
  );
}
