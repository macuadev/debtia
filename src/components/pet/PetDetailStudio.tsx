"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createPetZones, type PetZoneLayer } from "@/components/pet/pet-zones";
import {
  PET_DETAIL_BRUSH,
  createDetailCanvas,
  loadDetailImage,
  sampleImageColor,
  strokeDetail,
  uvToDetailPoint,
  type DetailPoint,
} from "@/lib/pet-detail";
import {
  DEFAULT_PET_LOOKS,
  FUR_SWATCHES,
  PET_DETAIL_MAX,
  type DogBreed,
  type PetKind,
  type PetLook,
} from "@/lib/pet";

const TOOLS = [
  { id: "orbit", label: "Girar", hint: "Arrastrá para girar. Usá la rueda o pellizcá para acercarte." },
  { id: "paint", label: "Pintar", hint: "Elegí un color y pintá cualquier parte del cuerpo." },
  { id: "erase", label: "Borrar", hint: "Pasá la goma para sacar la pintura de detalle." },
  { id: "repaint", label: "Repintar", hint: "Volvé a pintar encima con el color elegido." },
  { id: "eyedrop", label: "Cuentagotas", hint: "Tocá la foto del gatito para tomar el color exacto." },
] as const;

type Tool = (typeof TOOLS)[number]["id"];

const REGIONS = [
  { id: "nose", label: "Nariz", bones: ["jaw", "head"], offset: new THREE.Vector3(0.04, 0.1, 0.32), distance: 0.7 },
  { id: "whiskers", label: "Bigotes", bones: ["head", "jaw"], offset: new THREE.Vector3(0.26, 0.04, 0.22), distance: 0.66 },
  { id: "ears", label: "Orejas", bones: ["ear.L", "ear.R", "ear.L_02"], offset: new THREE.Vector3(0.12, 0.24, 0.18), distance: 0.78 },
  { id: "inner-ears", label: "Interior de orejas", bones: ["head", "ear.L", "ear.R"], offset: new THREE.Vector3(0.02, 0.08, 0.38), distance: 0.58 },
  { id: "paws", label: "Patitas", bones: ["frontFoot.L", "frontToe.L", "frontFoot.R"], offset: new THREE.Vector3(0.18, 0.08, 0.22), distance: 0.62 },
  { id: "belly", label: "Pancita", bones: ["hips", "spine2"], offset: new THREE.Vector3(0.2, -0.42, 0.16), distance: 0.86 },
  { id: "back", label: "Espalda", bones: ["spine2", "spine_04", "chest"], offset: new THREE.Vector3(0.08, 0.32, 0.08), distance: 0.84 },
  { id: "tail", label: "Cola", bones: ["tail3", "tail4", "tail2", "tail_05"], offset: new THREE.Vector3(-0.26, 0.12, 0.12), distance: 0.74 },
] as const;

const PAINT_SWATCHES = [
  ...FUR_SWATCHES,
  { id: "rosa", label: "Rosa", value: "#e28aa0" },
  { id: "rojo", label: "Rojo", value: "#c4455a" },
] as const;

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;
const DIST_MIN = 0.16;
const DIST_MAX = 2.4;

type View = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Object3D | null;
  zones: PetZoneLayer;
  paint: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  target: THREE.Vector3;
  yaw: number;
  pitch: number;
  distance: number;
};

type Gesture = {
  pointerId: number;
  mode: "orbit" | "paint" | "pinch";
  x: number;
  y: number;
  last: DetailPoint | null;
  pinch: number;
};

function modelUrl(kind: PetKind, breed: DogBreed) {
  if (kind === "dog") return `/pets/models/dog-${breed}.glb`;
  if (kind === "bunny") return "/pets/models/rabbit.glb";
  return "/pets/models/cat.glb";
}

function isLikelyImage(file: File) {
  if (file.type.startsWith("image/")) return true;
  return !file.type && IMAGE_EXT.test(file.name);
}

function findBone(root: THREE.Object3D, names: readonly string[]) {
  for (const name of names) {
    const node = root.getObjectByName(name) ?? root.getObjectByName(name.replaceAll(".", ""));
    if (node) return node;
  }
  return null;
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
  if (!view.root) return null;
  const rect = canvas.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
    1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2,
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, view.camera);
  view.root.updateMatrixWorld(true);
  const hit = raycaster.intersectObjects(paintMeshes(view.root), false)[0];
  if (!hit?.uv) return null;
  return uvToDetailPoint(hit.uv);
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
  const photoRef = useRef<HTMLImageElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const viewRef = useRef<View | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const lookRef = useRef(look);
  const [fullscreen, setFullscreen] = useState(false);
  const [tool, setTool] = useState<Tool>("paint");
  const [paintColor, setPaintColor] = useState(look.fur || "#c4844c");
  const [brush, setBrush] = useState(PET_DETAIL_BRUSH);
  const [tooBig, setTooBig] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [region, setRegion] = useState<string>("nose");
  const [zoom, setZoom] = useState(1.85);

  useEffect(() => {
    lookRef.current = look;
  });

  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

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
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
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
      texture,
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
      render(view);
    });
    observer.observe(canvas);

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.load(modelUrl(kind, lookRef.current.dogBreed), (gltf) => {
      if (cancelled || viewRef.current !== view) return;
      const root = gltf.scene;
      frameModel(root);
      tintModel(root, lookRef.current, kind, zones);
        zones.update(lookRef.current, false);
        zones.previewDetail(paint);
        scene.add(root);
        view.root = root;
        const box = new THREE.Box3().setFromObject(root);
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        view.target.copy(sphere.center);
        view.distance = THREE.MathUtils.clamp(sphere.radius * 3.4, 1.35, DIST_MAX);
        setZoom(view.distance);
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
      },
    );

    const tick = () => {
      if (viewRef.current !== view) return;
      zones.update(lookRef.current, false);
      render(view);
      frame = window.requestAnimationFrame(tick);
    };
    let frame = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (viewRef.current === view) viewRef.current = null;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      zones.dispose();
      texture.dispose();
      renderer.dispose();
    };
  }, [fullscreen, kind]);

  const commit = () => {
    const view = viewRef.current;
    if (!view) return;
    const next = view.paint.toDataURL("image/png");
    const oversized = next.length > PET_DETAIL_MAX;
    setTooBig(oversized);
    view.paint.dataset.dirty = "0";
    if (!oversized) onChange({ detail: next });
  };

  const paintTo = (point: DetailPoint) => {
    const view = viewRef.current;
    const gesture = gestureRef.current;
    if (!view || !gesture) return;
    const ctx = view.paint.getContext("2d");
    if (!ctx) return;
    const from = gesture.last ?? point;
    const jumped = Math.hypot(point.x - from.x, point.y - from.y) > 90;
    strokeDetail(ctx, jumped ? point : from, point, {
      color: paintColor,
      size: tool === "erase" ? brush * 1.6 : brush,
      erase: tool === "erase",
    });
    gesture.last = point;
    view.paint.dataset.dirty = "1";
    syncTexture(view);
  };

  const focusRegion = (id: (typeof REGIONS)[number]["id"]) => {
    const view = viewRef.current;
    const regionDef = REGIONS.find((item) => item.id === id);
    if (!view?.root || !regionDef) return;
    const bone = findBone(view.root, regionDef.bones);
    const point = new THREE.Vector3();
    if (bone) bone.getWorldPosition(point);
    else new THREE.Box3().setFromObject(view.root).getCenter(point);
    if (id === "belly") point.y -= 0.08;
    view.target.copy(point);
    view.distance = regionDef.distance;
    const offset = regionDef.offset.clone().normalize();
    view.yaw = Math.atan2(offset.x, offset.z);
    view.pitch = THREE.MathUtils.clamp(Math.asin(offset.y), -0.9, 1.1);
    setRegion(id);
    setZoom(view.distance);
    render(view);
  };

  const zoomBy = (factor: number) => {
    const view = viewRef.current;
    if (!view) return;
    view.distance = THREE.MathUtils.clamp(view.distance * factor, DIST_MIN, DIST_MAX);
    setZoom(view.distance);
    render(view);
  };

  const clearDetail = () => {
    const view = viewRef.current;
    if (!view) return;
    view.paint.getContext("2d")?.clearRect(0, 0, view.paint.width, view.paint.height);
    view.paint.dataset.dirty = "0";
    setTooBig(false);
    syncTexture(view);
    onChange({ detail: "" });
  };

  const onPickPhoto = (file: File | null) => {
    setPhotoError(null);
    if (!file) return;
    if (!isLikelyImage(file)) {
      setPhotoError("Elegí una foto (JPG, PNG, WEBP o similar).");
      return;
    }
    if (file.size > 8_000_000) {
      setPhotoError("La foto pesa demasiado. Probá con una de menos de 8 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setTool("eyedrop");
  };

  const samplePhoto = (event: React.PointerEvent<HTMLImageElement>) => {
    const image = photoRef.current;
    if (!image || !image.naturalWidth) return;
    const rect = image.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * image.naturalWidth;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * image.naturalHeight;
    const color = sampleImageColor(image, image.naturalWidth, image.naturalHeight, x, y);
    if (!color) return;
    setPaintColor(color);
    setPicked(color);
    setTool("paint");
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const view = viewRef.current;
    if (!view) return;
    canvas.setPointerCapture(event.pointerId);
    if (tool === "orbit" || event.button === 1 || event.button === 2) {
      gestureRef.current = {
        pointerId: event.pointerId,
        mode: "orbit",
        x: event.clientX,
        y: event.clientY,
        last: null,
        pinch: 0,
      };
      return;
    }
    if (tool === "eyedrop") return;
    const point = hitPoint(view, canvas, event.clientX, event.clientY);
    gestureRef.current = {
      pointerId: event.pointerId,
      mode: "paint",
      x: event.clientX,
      y: event.clientY,
      last: point,
      pinch: 0,
    };
    if (point) paintTo(point);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const gesture = gestureRef.current;
    const view = viewRef.current;
    if (!gesture || !view || gesture.pointerId !== event.pointerId) return;
    if (gesture.mode === "orbit") {
      view.yaw -= (event.clientX - gesture.x) * 0.01;
      view.pitch = THREE.MathUtils.clamp(view.pitch + (event.clientY - gesture.y) * 0.01, -1.15, 1.2);
      gesture.x = event.clientX;
      gesture.y = event.clientY;
      render(view);
      return;
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) / 2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const point = hitPoint(
        view,
        event.currentTarget,
        gesture.x + (event.clientX - gesture.x) * t,
        gesture.y + (event.clientY - gesture.y) * t,
      );
      if (point) paintTo(point);
    }
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  };

  const endGesture = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (gesture?.mode === "paint") commit();
  };

  const editor = (
    <div className="flex min-h-full flex-col gap-3 p-3 sm:p-4 lg:h-full lg:min-h-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">Modo detalle</p>
          <p className="text-xs text-[var(--muted)]">
            Acercate a la nariz, patitas, pancita, espalda, orejas, bigotes o cola y pintá con el color real.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFullscreen(false)}
          className="rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
        >
          Cerrar
        </button>
      </div>

      <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <div className="flex flex-col gap-2 lg:min-h-0">
          <canvas
            ref={canvasRef}
            className="h-[46vh] w-full touch-none rounded-2xl bg-black/30 ring-1 ring-white/10 lg:h-auto lg:min-h-[42vh] lg:flex-1"
            aria-label="Gatito 3D para pintar en detalle"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
            onWheel={(event) => {
              event.preventDefault();
              zoomBy(event.deltaY > 0 ? 1.08 : 0.92);
            }}
            onContextMenu={(event) => event.preventDefault()}
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Acercar partes del cuerpo">
            {REGIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={region === item.id}
                onClick={() => focusRegion(item.id)}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  region === item.id ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--ink)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => zoomBy(0.82)}
              className="shrink-0 rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
            >
              Acercar
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.18)}
              className="shrink-0 rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
            >
              Alejar
            </button>
            <label className="flex min-w-40 flex-1 items-center gap-2 text-xs text-[var(--muted)]">
              Zoom
              <input
                type="range"
                min={DIST_MIN}
                max={DIST_MAX}
                step={0.02}
                value={zoom}
                aria-label="Zoom del modo detalle"
                onChange={(event) => {
                  const view = viewRef.current;
                  if (!view) return;
                  view.distance = Number(event.target.value);
                  setZoom(view.distance);
                  render(view);
                }}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>
        </div>

        <div className="space-y-3 lg:min-h-0 lg:overflow-y-auto">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Herramientas de detalle">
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
              onClick={clearDetail}
              className="rounded-full bg-[var(--chip)] px-3 py-1.5 text-sm text-[var(--ink)]"
            >
              Borrar detalle
            </button>
          </div>
          <p className="text-sm text-[var(--muted)]">{TOOLS.find((option) => option.id === tool)?.hint}</p>
          {tooBig ? (
            <p role="alert" className="text-xs text-[var(--warn)]">
              El detalle quedó muy pesado y el último cambio no se guardó. Borrá un poco para seguir.
            </p>
          ) : null}

          <label className="block text-xs text-[var(--muted)]">
            Tamaño del pincel
            <input
              type="range"
              min={6}
              max={48}
              step={1}
              value={brush}
              aria-label="Tamaño del pincel de detalle"
              onChange={(event) => setBrush(Number(event.target.value))}
              className="mt-2 w-full accent-[var(--accent)]"
            />
          </label>

          <div className="rounded-xl bg-black/20 p-3 ring-1 ring-white/10">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm text-[var(--ink)]">Paleta</p>
              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                Cualquier color
                <input
                  type="color"
                  value={paintColor}
                  aria-label="Color personalizado del pincel"
                  onChange={(event) => setPaintColor(event.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent p-0"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Paleta de colores">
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
              <span
                className="h-8 w-8 rounded-full ring-2 ring-[var(--ok)]"
                style={{ background: paintColor }}
                title={paintColor}
                aria-label={`Color actual ${paintColor}`}
              />
            </div>
            {picked ? <p className="mt-2 text-xs text-[var(--muted)]">Color tomado de la foto: {picked}</p> : null}
          </div>

          <div className="space-y-2 rounded-xl bg-black/20 p-3 ring-1 ring-white/10">
            <p className="text-sm text-[var(--ink)]">Foto de referencia</p>
            <p className="text-xs text-[var(--muted)]">
              Subí la foto del gatito real y usá el cuentagotas para pintar cada zona con su color.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
              aria-label="Subir foto del gatito real"
              className="sr-only"
              onChange={(event) => {
                onPickPhoto(event.target.files?.[0] ?? null);
                event.currentTarget.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white"
            >
              Subir foto del gatito
            </button>
            {photoUrl ? (
              <img
                ref={photoRef}
                src={photoUrl}
                alt="Foto de referencia del gatito"
                className={`max-h-56 w-full rounded-xl object-contain ring-1 ring-white/10 ${
                  tool === "eyedrop" ? "cursor-crosshair" : "cursor-pointer"
                }`}
                onPointerDown={samplePhoto}
              />
            ) : null}
            {photoError ? (
              <p role="alert" className="text-xs text-[var(--warn)]">
                {photoError}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  if (!fullscreen) {
    return (
      <div className="space-y-2 rounded-xl bg-black/15 p-3">
        <p className="text-sm text-[var(--ink)]">Modo detalle</p>
        <p className="text-xs text-[var(--muted)]">
          Pantalla completa con zoom para pintar nariz, patitas, pancita, espalda, orejas, bigotes y cola. El modo de
          manchas en cola y cabeza sigue disponible.
        </p>
        <button
          type="button"
          onClick={() => setFullscreen(true)}
          className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white"
        >
          Abrir modo detalle
        </button>
      </div>
    );
  }

  const shell = (
    <div
      className="fixed inset-0 z-[90] overflow-y-auto bg-[var(--background)] lg:overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Editor de detalle del gatito a pantalla completa"
    >
      {editor}
    </div>
  );
  return typeof document !== "undefined" ? createPortal(shell, document.body) : shell;
}
