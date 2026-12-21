"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function makePetBowl(filled: boolean) {
  const group = new THREE.Group();
  const ceramic = new THREE.MeshStandardMaterial({ color: "#f7f1e8", roughness: 0.28, metalness: 0.06 });
  const lip = new THREE.MeshStandardMaterial({ color: "#e7c7a4", roughness: 0.4, metalness: 0.04 });
  const inner = new THREE.MeshStandardMaterial({ color: "#f3e4d4", roughness: 0.55 });
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.05, 0.01),
    new THREE.Vector2(0.062, 0.016),
    new THREE.Vector2(0.086, 0.03),
    new THREE.Vector2(0.1, 0.052),
    new THREE.Vector2(0.104, 0.068),
    new THREE.Vector2(0.096, 0.074),
    new THREE.Vector2(0.086, 0.06),
    new THREE.Vector2(0.072, 0.036),
    new THREE.Vector2(0.04, 0.024),
    new THREE.Vector2(0.0, 0.022),
  ];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), ceramic);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.009, 10, 36), lip);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.07;
  rim.castShadow = true;
  group.add(rim);
  const well = new THREE.Mesh(new THREE.CircleGeometry(0.08, 28), inner);
  well.rotation.x = -Math.PI / 2;
  well.position.y = 0.034;
  group.add(well);
  if (filled) {
    const food = new THREE.MeshStandardMaterial({ color: "#8d552c", roughness: 0.78 });
    const dark = new THREE.MeshStandardMaterial({ color: "#6a3d22", roughness: 0.84 });
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 12), food);
    mound.scale.set(1.08, 0.52, 1.08);
    mound.position.y = 0.056;
    mound.castShadow = true;
    group.add(mound);
    const bits: [number, number, number, number][] = [
      [-0.022, 0.072, 0.012, 0.014],
      [0.02, 0.074, -0.014, 0.013],
      [0.006, 0.078, 0.02, 0.012],
      [-0.008, 0.076, -0.018, 0.011],
      [0.016, 0.07, 0.016, 0.01],
    ];
    for (const [x, y, z, size] of bits) {
      const bit = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), size > 0.012 ? food : dark);
      bit.position.set(x, y, z);
      bit.castShadow = true;
      group.add(bit);
    }
  }
  return group;
}

export function PetBowl({ filled = true, compact = false }: { filled?: boolean; compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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
    camera.position.set(0.15, 0.19, 0.2);
    camera.lookAt(0, 0.042, 0);
    scene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 1.3));
    const key = new THREE.DirectionalLight("#fff1dc", 2.1);
    key.position.set(0.4, 0.8, 0.5);
    scene.add(key);
    const bowl = makePetBowl(filled);
    scene.add(bowl);
    const resize = () => {
      const width = canvas.clientWidth || 56;
      const height = canvas.clientHeight || 36;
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
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      });
      renderer.dispose();
    };
  }, [filled]);

  return <canvas ref={canvasRef} className={compact ? "h-12 w-20" : "h-[4.6rem] w-28"} aria-hidden />;
}
