"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { DEFAULT_BOWL_LOOK, type BowlLook } from "@/lib/pet";

function shade(hex: string, amount: number) {
  const color = new THREE.Color(hex);
  color.offsetHSL(0, 0, amount);
  return `#${color.getHexString()}`;
}

function addKibble(group: THREE.Group) {
  const pieces: { x: number; y: number; z: number; rx: number; ry: number; rz: number; color: string; sx: number }[] = [
    { x: -0.028, y: 0.05, z: 0.01, rx: 0.4, ry: 0.2, rz: 0.3, color: "#c47a3c", sx: 1.15 },
    { x: 0.024, y: 0.052, z: -0.012, rx: -0.3, ry: 0.5, rz: -0.2, color: "#a35b28", sx: 1.05 },
    { x: 0.004, y: 0.058, z: 0.022, rx: 0.2, ry: -0.4, rz: 0.6, color: "#d4924e", sx: 0.95 },
    { x: -0.012, y: 0.06, z: -0.02, rx: 0.5, ry: 0.1, rz: -0.4, color: "#8a4a22", sx: 1 },
    { x: 0.018, y: 0.056, z: 0.016, rx: -0.2, ry: 0.7, rz: 0.15, color: "#b56a32", sx: 0.9 },
    { x: -0.03, y: 0.048, z: -0.008, rx: 0.1, ry: -0.6, rz: 0.25, color: "#c98445", sx: 0.85 },
    { x: 0.03, y: 0.049, z: 0.004, rx: 0.35, ry: 0.25, rz: -0.5, color: "#9a5426", sx: 0.88 },
    { x: 0.0, y: 0.064, z: -0.002, rx: -0.15, ry: 0.3, rz: 0.45, color: "#e0a05a", sx: 0.8 },
  ];
  for (const piece of pieces) {
    const material = new THREE.MeshStandardMaterial({ color: piece.color, roughness: 0.62, metalness: 0.04 });
    const bit = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.016, 4, 8), material);
    bit.scale.set(piece.sx, 0.72, 0.9);
    bit.position.set(piece.x, piece.y, piece.z);
    bit.rotation.set(piece.rx, piece.ry, piece.rz);
    bit.castShadow = true;
    group.add(bit);
  }
}

export function makePetBowl(filled: boolean, look: BowlLook = DEFAULT_BOWL_LOOK) {
  const group = new THREE.Group();
  const ceramic = new THREE.MeshStandardMaterial({ color: look.color, roughness: 0.32, metalness: 0.05 });
  const lip = new THREE.MeshStandardMaterial({ color: shade(look.color, -0.12), roughness: 0.4, metalness: 0.04 });
  const inner = new THREE.MeshStandardMaterial({ color: shade(look.color, 0.06), roughness: 0.55 });
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.034, 0.0),
    new THREE.Vector2(0.04, 0.008),
    new THREE.Vector2(0.05, 0.014),
    new THREE.Vector2(0.07, 0.026),
    new THREE.Vector2(0.08, 0.044),
    new THREE.Vector2(0.084, 0.056),
    new THREE.Vector2(0.076, 0.061),
    new THREE.Vector2(0.068, 0.05),
    new THREE.Vector2(0.056, 0.03),
    new THREE.Vector2(0.032, 0.02),
    new THREE.Vector2(0.0, 0.018),
  ];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), ceramic);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.007, 10, 36), lip);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.058;
  rim.castShadow = true;
  group.add(rim);
  const well = new THREE.Mesh(new THREE.CircleGeometry(0.064, 28), inner);
  well.rotation.x = -Math.PI / 2;
  well.position.y = 0.028;
  group.add(well);

  if (filled) addKibble(group);
  return group;
}

export function PetBowl({
  filled = true,
  compact = false,
  look = DEFAULT_BOWL_LOOK,
}: {
  filled?: boolean;
  compact?: boolean;
  look?: BowlLook;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lookKey = `${look.color}|${look.letterColor}|${look.name}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 4);
    camera.position.set(0.12, 0.15, 0.18);
    camera.lookAt(0, 0.034, 0);
    scene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 1.3));
    const key = new THREE.DirectionalLight("#fff1dc", 2.1);
    key.position.set(0.4, 0.8, 0.5);
    scene.add(key);
    const bowl = makePetBowl(filled, look);
    scene.add(bowl);
    const resize = () => {
      const width = canvas.clientWidth || 48;
      const height = canvas.clientHeight || 32;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const material = mesh.material;
        const disposeMaterial = (item: THREE.Material) => {
          item.dispose();
        };
        if (Array.isArray(material)) material.forEach(disposeMaterial);
        else disposeMaterial(material);
      });
      renderer.dispose();
    };
    // lookKey captures the bowl appearance fields used to rebuild the scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filled, lookKey]);

  return (
    <span className="inline-flex flex-col items-center">
      <canvas ref={canvasRef} className="h-14 w-24" aria-hidden />
      {look.name ? (
        <span className="mt-0.5 max-w-24 truncate text-center text-[11px] font-semibold leading-none" style={{ color: look.letterColor }}>
          {look.name}
        </span>
      ) : null}
    </span>
  );
}
