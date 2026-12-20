"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DEFAULT_PET_LOOKS, type CatStyle, type PetLook, type PetMood } from "@/lib/pet";

export type PetSceneProps = {
  mood: PetMood;
  look?: PetLook;
  eating?: boolean;
  walking?: boolean;
  sitting?: boolean;
  petting?: boolean;
  grabbing?: boolean;
  happy?: boolean;
  pleading?: boolean;
  facing?: "left" | "right";
  preview?: boolean;
  label: string;
};

type ClipName = "walk" | "run" | "idle" | "sleep" | "act-cute";
type Overlay = "none" | "sniff" | "pain" | "paw" | "getup";

type Drive = {
  clip: ClipName;
  overlay: Overlay;
  facing: "left" | "right";
  dead: boolean;
};

const PREVIEW_REEL: { clip: ClipName; overlay: Overlay; ms: number }[] = [
  { clip: "walk", overlay: "none", ms: 2400 },
  { clip: "run", overlay: "none", ms: 1800 },
  { clip: "idle", overlay: "none", ms: 2000 },
  { clip: "act-cute", overlay: "paw", ms: 2800 },
  { clip: "idle", overlay: "sniff", ms: 2200 },
  { clip: "idle", overlay: "pain", ms: 2200 },
  { clip: "sleep", overlay: "none", ms: 2200 },
  { clip: "idle", overlay: "getup", ms: 1400 },
];

const STYLE_TINT: Record<CatStyle, string | null> = {
  clasico: null,
  atigrado: "#d7b48a",
  esmoquin: "#4a433e",
  siames: "#f3eadc",
  carey: "#e0a066",
  esponjoso: "#f6e2cc",
};

function driveFor(props: PetSceneProps, previewStep: number): Drive {
  const dead = props.mood === "dead";
  if (props.preview && !dead) {
    const step = PREVIEW_REEL[previewStep % PREVIEW_REEL.length];
    return { clip: step.clip, overlay: step.overlay, facing: "right", dead: false };
  }
  if (dead) return { clip: "sleep", overlay: "none", facing: props.facing ?? "right", dead: true };
  if (props.pleading) return { clip: "idle", overlay: "pain", facing: "right", dead: false };
  if (props.walking && !props.sitting && !props.eating && !props.petting && !props.grabbing) {
    return {
      clip: props.mood === "hungry" ? "run" : "walk",
      overlay: "none",
      facing: props.facing ?? "right",
      dead: false,
    };
  }
  if (props.mood === "hungry") {
    return { clip: "idle", overlay: "pain", facing: props.facing ?? "right", dead: false };
  }
  if (props.eating) return { clip: "idle", overlay: "sniff", facing: props.facing ?? "right", dead: false };
  if (props.grabbing) return { clip: "idle", overlay: "paw", facing: props.facing ?? "right", dead: false };
  if (props.petting) {
    return { clip: "act-cute", overlay: "paw", facing: props.facing ?? "right", dead: false };
  }
  if (props.happy) {
    return { clip: "act-cute", overlay: "none", facing: props.facing ?? "right", dead: false };
  }
  if (props.sitting) return { clip: "sleep", overlay: "none", facing: props.facing ?? "right", dead: false };
  return { clip: "idle", overlay: "none", facing: props.facing ?? "right", dead: false };
}

function applyTint(root: THREE.Object3D, look: PetLook, dead: boolean) {
  const customFur = look.fur.toLowerCase() !== DEFAULT_PET_LOOKS.cat.fur.toLowerCase();
  const tint = dead ? "#8d8680" : (STYLE_TINT[look.catStyle] ?? (customFur ? look.fur : "#ffffff"));
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const std = material as THREE.MeshStandardMaterial;
      if (!std.color) continue;
      std.color.set(tint);
      if (dead) {
        std.roughness = 1;
      }
    }
  });
}

function bone(root: THREE.Object3D, name: string) {
  return root.getObjectByName(name) ?? null;
}

export function PetScene(props: PetSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const look = props.look ?? DEFAULT_PET_LOOKS.cat;

  useEffect(() => {
    propsRef.current = props;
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
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 20);
    camera.position.set(2.85, 0.72, 0.06);
    camera.lookAt(0, 0.4, 0);

    scene.add(new THREE.HemisphereLight("#fff4e6", "#3a2c24", 1.45));
    const key = new THREE.DirectionalLight("#fff1dc", 2.6);
    key.position.set(1.6, 2.8, 1.4);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.DirectionalLight("#c5d7ff", 0.45);
    rim.position.set(-1.8, 1.4, -1.2);
    scene.add(rim);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), new THREE.ShadowMaterial({ opacity: 0.28 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.002;
    ground.receiveShadow = true;
    scene.add(ground);

    const facing = new THREE.Group();
    scene.add(facing);

    let mixer: THREE.AnimationMixer | null = null;
    let root: THREE.Object3D | null = null;
    const actions = new Map<ClipName, THREE.AnimationAction>();
    let current: ClipName | null = null;
    let previousClip: ClipName | null = null;
    let getupUntil = 0;
    let previewStep = 0;
    let previewUntil = 0;
    let disposed = false;

    const loader = new GLTFLoader();
    loader.load(
      "/pets/models/cat.glb",
      (gltf) => {
        if (disposed) return;
        root = gltf.scene;
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        });
        applyTint(root, propsRef.current.look ?? DEFAULT_PET_LOOKS.cat, propsRef.current.mood === "dead");
        facing.add(root);
        mixer = new THREE.AnimationMixer(root);
        for (const clip of gltf.animations) {
          if (clip.name === "walk" || clip.name === "run" || clip.name === "idle" || clip.name === "sleep" || clip.name === "act-cute") {
            const action = mixer.clipAction(clip);
            action.enabled = true;
            actions.set(clip.name, action);
          }
        }
        canvas.dataset.ready = "1";
      },
      undefined,
      () => {
        canvas.dataset.failed = "1";
      },
    );

    const resize = () => {
      const width = canvas.clientWidth || 160;
      const height = canvas.clientHeight || 112;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const live = propsRef.current;
      if (live.preview && now > previewUntil) {
        previewStep = (previewStep + 1) % PREVIEW_REEL.length;
        previewUntil = now + PREVIEW_REEL[previewStep].ms;
      }
      const drive = driveFor(live, previewStep);
      if (previousClip === "sleep" && drive.clip !== "sleep" && drive.overlay !== "getup") {
        getupUntil = now + 700;
      }
      previousClip = drive.clip;
      const overlay: Overlay = now < getupUntil ? "getup" : drive.overlay;

      const yaw = drive.facing === "left" ? 0 : Math.PI;
      facing.rotation.y += (yaw - facing.rotation.y) * 0.18;

      if (mixer && root && actions.size) {
        const next = drive.clip;
        if (current !== next) {
          const incoming = actions.get(next);
          const outgoing = current ? actions.get(current) : undefined;
          if (incoming) {
            incoming.reset();
            incoming.setEffectiveTimeScale(next === "run" ? 1.15 : 1);
            incoming.setEffectiveWeight(1);
            incoming.play();
            if (outgoing && outgoing !== incoming) incoming.crossFadeFrom(outgoing, 0.28, false);
          }
          current = next;
        }
        mixer.update(reduced ? 0 : dt);

        const head = bone(root, "head");
        const neck = bone(root, "neck2");
        const jaw = bone(root, "jaw");
        const earL = bone(root, "ear.L");
        const earR = bone(root, "ear.R");
        const paw = bone(root, "frontUpr.L");
        const t = now / 1000;
        if (overlay === "sniff") {
          if (neck) neck.rotation.x += 0.45;
          if (head) head.rotation.x += 0.35 + Math.sin(t * 6) * 0.05;
          if (jaw) jaw.rotation.x += 0.08;
        } else if (overlay === "pain") {
          if (neck) neck.rotation.x += 0.28;
          if (head) head.rotation.z += Math.sin(t * 7) * 0.06;
          if (earL) earL.rotation.z -= 0.45;
          if (earR) earR.rotation.z += 0.45;
          facing.position.y = -0.03;
        } else if (overlay === "paw" && paw) {
          paw.rotation.z -= 0.85 + Math.sin(t * 5) * 0.12;
          if (head) head.rotation.y += 0.2;
        } else if (overlay === "getup") {
          if (head) head.rotation.x -= 0.15;
          facing.position.y = 0;
        } else {
          facing.position.y = 0;
        }
      }

      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      mixer?.stopAllAction();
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
  }, [look.catStyle, look.fur, props.mood]);

  return <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={props.label} />;
}
