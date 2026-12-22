"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  DEFAULT_BOWL_LOOK,
  DEFAULT_PET_LOOKS,
  type BowlLook,
  type CatStyle,
  type DogBreed,
  type PetKind,
  type PetLook,
  type PetMood,
  type PetPattern,
} from "@/lib/pet";
import { bowlLookKey, disposeBowlObject, makePetBowl } from "@/components/pet/PetBowl";
import { createPetZones, type PetZoneLayer } from "@/components/pet/pet-zones";
import { isPetDetailStudioOpen, PET_DETAIL_STUDIO_EVENT } from "@/lib/pet-detail-session";

export type PetGroom = "lick" | "scratch";

export type PetSceneProps = {
  kind?: PetKind;
  mood: PetMood;
  look?: PetLook;
  eating?: boolean;
  feeding?: boolean;
  walking?: boolean;
  sitting?: boolean;
  lying?: boolean;
  petting?: boolean;
  grabbing?: boolean;
  happy?: boolean;
  pleading?: boolean;
  cute?: boolean;
  grooming?: PetGroom | null;
  facing?: "left" | "right" | "user";
  preview?: boolean;
  fullness?: number;
  bowlLook?: BowlLook;
  label: string;
};

type ClipName = "walk" | "run" | "idle" | "sleep" | "act-cute" | "eat";
type Overlay = "none" | "sniff" | "eat" | "pain" | "paw" | "getup" | "sit" | "pet" | "lick" | "scratch" | "look" | "beg";

type Drive = {
  clip: ClipName;
  overlay: Overlay;
  facing: "left" | "right" | "user";
  dead: boolean;
};

const PREVIEW_REEL: { clip: ClipName; overlay: Overlay; facing: Drive["facing"]; ms: number }[] = [
  { clip: "walk", overlay: "none", facing: "right", ms: 2200 },
  { clip: "run", overlay: "none", facing: "right", ms: 1600 },
  { clip: "idle", overlay: "sit", facing: "right", ms: 2600 },
  { clip: "sleep", overlay: "none", facing: "right", ms: 2400 },
  { clip: "idle", overlay: "pet", facing: "user", ms: 2400 },
  { clip: "idle", overlay: "lick", facing: "right", ms: 2600 },
  { clip: "idle", overlay: "scratch", facing: "right", ms: 2600 },
  { clip: "act-cute", overlay: "look", facing: "user", ms: 2800 },
  { clip: "idle", overlay: "beg", facing: "user", ms: 2800 },
  { clip: "idle", overlay: "eat", facing: "right", ms: 3200 },
  { clip: "idle", overlay: "sniff", facing: "right", ms: 1800 },
  { clip: "idle", overlay: "pain", facing: "right", ms: 1800 },
  { clip: "idle", overlay: "getup", facing: "right", ms: 1200 },
];

const STYLE_TINT: Record<CatStyle, string | null> = {
  clasico: null,
  atigrado: "#d7b48a",
  esmoquin: "#4a433e",
  siames: "#f3eadc",
  carey: "#e0a066",
  esponjoso: "#f6e2cc",
};

const FACE_YAW = { left: 0, right: Math.PI, user: Math.PI / 2 } as const;

function driveFor(props: PetSceneProps, previewStep: number): Drive {
  const dead = props.mood === "dead";
  const side = props.facing === "left" || props.facing === "right" ? props.facing : "right";
  if (props.preview && !dead) {
    const step = PREVIEW_REEL[previewStep % PREVIEW_REEL.length];
    return { clip: step.clip, overlay: step.overlay, facing: step.facing, dead: false };
  }
  if (dead) return { clip: "sleep", overlay: "none", facing: side, dead: true };
  if (props.petting) return { clip: "idle", overlay: "pet", facing: "user", dead: false };
  if (props.pleading) return { clip: "idle", overlay: "beg", facing: "user", dead: false };
  if (props.eating) {
    const posed = (props.kind ?? "cat") === "cat";
    return { clip: posed ? "idle" : "eat", overlay: posed ? "eat" : "none", facing: side, dead: false };
  }
  if ((props.feeding || props.walking) && !props.grabbing && !props.grooming) {
    return {
      clip: "walk",
      overlay: "none",
      facing: side,
      dead: false,
    };
  }
  if (props.cute || props.happy) return { clip: "act-cute", overlay: "look", facing: "user", dead: false };
  if (props.grabbing) return { clip: "idle", overlay: "paw", facing: side, dead: false };
  if (props.grooming === "lick") return { clip: "idle", overlay: "lick", facing: side, dead: false };
  if (props.grooming === "scratch") return { clip: "idle", overlay: "scratch", facing: side, dead: false };
  if (props.lying) return { clip: "sleep", overlay: "none", facing: side, dead: false };
  if (props.sitting) return { clip: "idle", overlay: "sit", facing: side, dead: false };
  if (props.mood === "hungry") {
    return { clip: "idle", overlay: "pain", facing: side, dead: false };
  }
  return { clip: "idle", overlay: "none", facing: side, dead: false };
}

const PATTERN_INDEX: Record<PetPattern, number> = {
  liso: 0,
  manchas: 1,
  puntos: 2,
  bicolor: 3,
  tricolor: 4,
  rayas: 5,
  carey: 6,
};

function underNamed(obj: THREE.Object3D, name: string) {
  let node: THREE.Object3D | null = obj;
  while (node) {
    if (node.name === name) return true;
    node = node.parent;
  }
  return false;
}

function visibleBounds(root: THREE.Object3D) {
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || underNamed(mesh, "beg-eyes")) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox || mesh.geometry.boundingBox.isEmpty()) return;
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

function placeModel(root: THREE.Object3D) {
  root.position.set(0, 0, 0);
  root.scale.setScalar(1);
  root.updateMatrixWorld(true);
  let box = visibleBounds(root);
  const height = Math.max(box.getSize(new THREE.Vector3()).y, 0.001);
  root.scale.setScalar(0.86 / height);
  root.updateMatrixWorld(true);
  box = visibleBounds(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
}

function modelUrl(kind: PetKind, breed: DogBreed) {
  if (kind === "dog") return `/pets/models/dog-${breed}.glb`;
  if (kind === "bunny") return "/pets/models/rabbit.glb";
  return "/pets/models/cat.glb";
}

function resolveClip(kind: PetKind, clip: ClipName, available: Map<string, THREE.AnimationAction>) {
  const aliases: Record<PetKind, Record<ClipName, string[]>> = {
    cat: {
      walk: ["walk"],
      run: ["run"],
      idle: ["idle"],
      sleep: ["sleep"],
      "act-cute": ["act-cute"],
      eat: ["idle"],
    },
    dog: {
      walk: ["walk"],
      run: ["run"],
      idle: ["idle"],
      sleep: ["idle"],
      "act-cute": ["wag-tail", "sit", "idle"],
      eat: ["eat", "idle"],
    },
    bunny: {
      walk: ["Armature|Running", "Armature|Jump"],
      run: ["Armature|Running"],
      idle: ["Armature|Basic", "Armature|Sitting.000"],
      sleep: ["Armature|Sitting.001", "Armature|Sitting.000"],
      "act-cute": ["Armature|Jump", "Armature|Guarding"],
      eat: ["Armature|Sitting.000", "Armature|Basic"],
    },
  };
  for (const name of aliases[kind][clip]) {
    if (available.has(name)) return name;
  }
  return available.keys().next().value ?? clip;
}

function paintPattern(material: THREE.MeshStandardMaterial, pattern: PetPattern, box: THREE.Box3, lightMarks: boolean) {
  const index = PATTERN_INDEX[pattern] ?? 0;
  const size = box.getSize(new THREE.Vector3());
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPattern = { value: index };
    shader.uniforms.uLightMarks = { value: lightMarks ? 1 : 0 };
    shader.uniforms.uMin = { value: box.min.clone() };
    shader.uniforms.uSize = { value: new THREE.Vector3(Math.max(size.x, 0.0001), Math.max(size.y, 0.0001), Math.max(size.z, 0.0001)) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPetPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPetPos = transformed;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vPetPos;
uniform float uPattern;
uniform float uLightMarks;
uniform vec3 uMin;
uniform vec3 uSize;
float petSpot(vec3 p, vec3 c, float r) { return smoothstep(r, r * 0.42, distance(p, c)); }
float petHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if (uPattern > 0.5) {
  vec3 p = (vPetPos - uMin) / uSize;
  float mark = 0.0;
  float light = 0.0;
  if (uPattern < 1.5) {
    float n = sin(p.x * 8.0 + p.z * 5.0) * sin(p.y * 7.0 - p.z * 6.0);
    n += 0.55 * sin(p.z * 13.0 + p.x * 6.0 + p.y * 3.0);
    mark = smoothstep(0.02, 0.32, n);
  } else if (uPattern < 2.5) {
    float n = sin(p.x * 26.0 + 0.4) * sin(p.y * 22.0) * sin(p.z * 24.0 + 1.1);
    mark = smoothstep(0.28, 0.62, n);
  } else if (uPattern < 3.5) {
    light = smoothstep(0.52, 0.30, p.y);
    light = max(light, petSpot(p, vec3(0.5, 0.46, 0.82), 0.24));
  } else if (uPattern < 4.5) {
    light = smoothstep(0.48, 0.28, p.y);
    float n = sin(p.x * 7.0 + p.z * 4.0) * sin(p.y * 6.5 - p.z * 5.0);
    mark = smoothstep(0.22, 0.5, n);
  } else if (uPattern < 5.5) {
    mark = smoothstep(0.55, 0.86, abs(sin(p.z * 20.0 + p.x * 2.4)));
    mark *= smoothstep(0.08, 0.22, p.y);
  } else {
    mark = smoothstep(0.16, 0.46, sin(p.x * 7.5 + p.z * 3.0) * sin(p.y * 6.0 - p.z * 4.0));
    light = smoothstep(0.18, 0.5, sin(p.z * 8.0 + 1.4) * sin(p.y * 5.5 + p.x * 2.0));
  }
  vec3 ink = uLightMarks > 0.5 ? vec3(0.90, 0.84, 0.72) : diffuseColor.rgb * 0.16;
  diffuseColor.rgb = mix(diffuseColor.rgb, ink, clamp(mark, 0.0, 1.0) * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.92, 0.86), clamp(light, 0.0, 1.0) * 0.9);
}`,
      );
  };
  material.customProgramCacheKey = () => `pet-pattern-${pattern}-${lightMarks ? 1 : 0}`;
  material.needsUpdate = true;
}

function applyTint(root: THREE.Object3D, look: PetLook, kind: PetKind, dead: boolean, zones: PetZoneLayer) {
  const styleTint = kind === "cat" ? STYLE_TINT[look.catStyle] : null;
  const customFur = look.fur.toLowerCase() !== DEFAULT_PET_LOOKS[kind].fur.toLowerCase();
  const tint = dead ? "#8d8680" : (styleTint ?? (customFur ? look.fur : "#ffffff"));
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const localBox = mesh.geometry.boundingBox ?? new THREE.Box3();
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const painted = source.map((material) => {
      const std = (material as THREE.MeshStandardMaterial).clone();
      if (!std.color) return std;
      std.color.set(tint);
      if (dead) std.roughness = 1;
      if (!dead && look.pattern !== "liso" && !localBox.isEmpty()) {
        paintPattern(std, look.pattern, localBox, kind === "dog" && look.dogBreed === "labrador");
      }
      zones.apply(mesh, std);
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? painted : painted[0];
  });
}

function bone(root: THREE.Object3D, name: string) {
  return root.getObjectByName(name) ?? root.getObjectByName(name.replaceAll(".", "")) ?? null;
}

function firstBone(root: THREE.Object3D, names: string[]) {
  for (const name of names) {
    const node = bone(root, name);
    if (node) return node;
  }
  return null;
}

function applyFullness(facing: THREE.Group, fullness: number) {
  const t = Math.max(0, Math.min(1, fullness));
  const width = 0.84 + t * 0.42;
  const height = 0.92 + t * 0.22;
  const depth = 0.82 + t * 0.7;
  facing.scale.set(width, height, depth);
}

function applySit(root: THREE.Object3D) {
  const hips = bone(root, "hips");
  const spine = bone(root, "spine2");
  const chest = bone(root, "chest");
  const rearUL = bone(root, "rearUpr.L");
  const rearUR = bone(root, "rearUpr.R");
  const rearLL = bone(root, "rearLwr.L");
  const rearLR = bone(root, "rearLwr.R");
  const rearFL = bone(root, "rearFoot.L");
  const rearFR = bone(root, "rearFoot.R");
  if (hips) {
    hips.position.y -= 0.08;
    hips.rotation.x += 0.12;
  }
  if (spine) spine.rotation.x -= 0.35;
  if (chest) chest.rotation.x -= 0.16;
  if (rearUL) rearUL.rotation.x += 1.1;
  if (rearUR) rearUR.rotation.x += 1.1;
  if (rearLL) rearLL.rotation.x -= 1.3;
  if (rearLR) rearLR.rotation.x -= 1.3;
  if (rearFL) rearFL.rotation.x += 0.35;
  if (rearFR) rearFR.rotation.x += 0.35;
}

function makeBegEyes() {
  const eyes = new THREE.Group();
  eyes.name = "beg-eyes";
  eyes.position.set(0, 0.02, 0.092);
  const radius = 0.054;
  const gap = 0.042;
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 18),
      new THREE.MeshStandardMaterial({ color: "#040404", roughness: 0.1, metalness: 0.32 }),
    );
    eye.position.set(side * gap, 0, 0);
    eye.scale.set(1.05, 1.22, 0.82);
    eyes.add(eye);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.22, 10, 8),
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    );
    glint.position.set(side * gap - radius * 0.28, radius * 0.34, radius * 0.72);
    eyes.add(glint);
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.1, 8, 6),
      new THREE.MeshBasicMaterial({ color: "#d7f0ff" }),
    );
    spark.position.set(side * gap + radius * 0.22, -radius * 0.18, radius * 0.74);
    eyes.add(spark);
  }
  eyes.visible = false;
  return eyes;
}

const BEG_BONES = [
  "frontUpr.L",
  "frontUpr.R",
  "frontLwr.L",
  "frontLwr.R",
  "clavicle.L",
  "clavicle.R",
  "head",
  "Head",
  "FrontUpLeg_L",
  "FrontUpLeg_R",
  "FrontLeg_L",
  "FrontLeg_R",
];
const EAT_BONES = [
  "hips",
  "spine2",
  "chest",
  "neck2",
  "head",
  "jaw",
  "tail1",
  "ear.L",
  "ear.R",
  "frontUpr.L",
  "frontUpr.R",
  "frontLwr.L",
  "frontLwr.R",
  "rearUpr.L",
  "rearUpr.R",
  "rearLwr.L",
  "rearLwr.R",
];

type HeldBone = {
  node: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
};

function captureHold(root: THREE.Object3D, names: string[]): HeldBone[] {
  const held: HeldBone[] = [];
  for (const name of names) {
    const node = bone(root, name);
    if (!node) continue;
    held.push({
      node,
      position: node.position.clone(),
      quaternion: node.quaternion.clone(),
    });
  }
  return held;
}

function captureBegHold(root: THREE.Object3D): HeldBone[] {
  return captureHold(root, BEG_BONES);
}

function restoreBegHold(held: HeldBone[]) {
  for (const item of held) {
    item.node.position.copy(item.position);
    item.node.quaternion.copy(item.quaternion);
  }
}

function applyBeg(root: THREE.Object3D, t: number) {
  const sway = Math.sin(t * 2.2) * 0.025;
  const left = firstBone(root, ["frontUpr.L", "FrontUpLeg_L", "frontLwr.L"]);
  const right = firstBone(root, ["frontUpr.R", "FrontUpLeg_R", "frontLwr.R"]);
  const lowerL = bone(root, "frontUpr.L") || bone(root, "FrontUpLeg_L") ? firstBone(root, ["frontLwr.L", "FrontLeg_L"]) : null;
  const lowerR = bone(root, "frontUpr.R") || bone(root, "FrontUpLeg_R") ? firstBone(root, ["frontLwr.R", "FrontLeg_R"]) : null;
  const clavL = bone(root, "clavicle.L");
  const clavR = bone(root, "clavicle.R");
  const head = firstBone(root, ["head", "Head"]);
  if (left) left.rotation.x -= 1.82 + sway;
  if (right) right.rotation.x -= 1.82 - sway;
  if (lowerL) {
    lowerL.rotation.x += 0.32;
    lowerL.rotation.y += 0.18;
  }
  if (lowerR) {
    lowerR.rotation.x += 0.32;
    lowerR.rotation.y -= 0.18;
  }
  if (clavL) clavL.rotation.z -= 1.05;
  if (clavR) clavR.rotation.z += 1.05;
  if (head) head.rotation.x += 0.02;
}

function applyLookAtUser(root: THREE.Object3D, amount = 1) {
  const head = bone(root, "head");
  const neck = bone(root, "neck2");
  if (neck) neck.rotation.y += 0.18 * amount;
  if (head) {
    head.rotation.y += 0.28 * amount;
    head.rotation.x -= 0.08 * amount;
  }
}

function applyEat(root: THREE.Object3D, t: number) {
  const chew = (Math.sin(t * 12.5) + 1) / 2;
  const nibble = Math.sin(t * 12.5);
  const swallow = Math.max(0, Math.sin(t * 2.1));
  const hips = bone(root, "hips");
  const spine = bone(root, "spine2");
  const chest = bone(root, "chest");
  const neck = bone(root, "neck2");
  const head = bone(root, "head");
  const jaw = bone(root, "jaw");
  const tail = bone(root, "tail1");
  const earL = bone(root, "ear.L");
  const earR = bone(root, "ear.R");
  const frontUL = bone(root, "frontUpr.L");
  const frontUR = bone(root, "frontUpr.R");
  const frontLL = bone(root, "frontLwr.L");
  const frontLR = bone(root, "frontLwr.R");

  if (hips) {
    hips.position.y -= 0.12;
    hips.rotation.x += 0.28;
  }
  if (spine) spine.rotation.x += 0.55;
  if (chest) chest.rotation.x += 0.28;
  if (frontUL) frontUL.rotation.x += 0.55;
  if (frontUR) frontUR.rotation.x += 0.55;
  if (frontLL) frontLL.rotation.x -= 0.7;
  if (frontLR) frontLR.rotation.x -= 0.7;
  if (neck) neck.rotation.x += 1.55 + nibble * 0.14 - swallow * 0.12;
  if (head) {
    head.rotation.x += 0.95 + nibble * 0.16 - swallow * 0.14;
    head.rotation.z += Math.sin(t * 4.4) * 0.05;
  }
  if (jaw) jaw.rotation.x += 0.12 + chew * 0.7;
  if (earL) earL.rotation.x += 0.1 + chew * 0.04;
  if (earR) earR.rotation.x += 0.1 + chew * 0.04;
  if (tail) tail.rotation.y += Math.sin(t * 3.1) * 0.24;
}

const HELD_BOWL_SCALE = 0.52;

export function PetScene(props: PetSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const orbitRef = useRef({ yaw: 0, pitch: 0 });
  const tapRef = useRef(0);
  const look = props.look ?? DEFAULT_PET_LOOKS.cat;
  const bowlAppearance = props.bowlLook ? bowlLookKey(props.bowlLook) : "";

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
    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 80);
    const baseCam = { x: 2.85, y: 0.72, z: 0.06 };
    camera.position.set(baseCam.x, baseCam.y, baseCam.z);
    camera.lookAt(0, 0.4, 0);
    const orbit = orbitRef.current;
    let dragging = false;
    let pointerId = -1;
    let dragX = 0;
    let dragY = 0;
    let dragged = false;
    const lookTarget = new THREE.Vector3();
    const orbitOffset = new THREE.Vector3();
    const orbitRight = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);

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
    const heldBowl = makePetBowl(true, propsRef.current.bowlLook ?? DEFAULT_BOWL_LOOK);
    heldBowl.visible = false;
    scene.add(heldBowl);
    let begEyes: THREE.Group | null = null;
    const zones = createPetZones();

    let mixer: THREE.AnimationMixer | null = null;
    let root: THREE.Object3D | null = null;
    const actions = new Map<string, THREE.AnimationAction>();
    const kind = props.kind ?? "cat";
    const lookCenter = new THREE.Vector3(0, 0.4, 0);
    let fitDist = 2.85;
    const frameModel = () => {
      if (!root) return;
      const savedScale = facing.scale.clone();
      facing.scale.set(1, 1, 1);
      facing.updateMatrixWorld(true);
      const box = visibleBounds(facing);
      if (!box.isEmpty()) {
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        lookCenter.copy(sphere.center);
        const fov = THREE.MathUtils.degToRad(camera.fov);
        const aspect = Math.max(camera.aspect || 1, 0.4);
        const vDist = sphere.radius / Math.sin(fov / 2);
        const hDist = sphere.radius / Math.sin(Math.atan(Math.tan(fov / 2) * aspect));
        fitDist = Math.max(vDist, hDist) * 1.18;
        camera.near = Math.max(0.02, fitDist / 180);
        camera.far = Math.max(40, fitDist * 8);
        camera.updateProjectionMatrix();
        ground.scale.setScalar(Math.max(1, sphere.radius * 1.8));
      }
      facing.scale.copy(savedScale);
      facing.updateMatrixWorld(true);
    };
    let current: string | null = null;
    let previousClip: ClipName | null = null;
    let begHold: HeldBone[] | null = null;
    let eatHold: HeldBone[] | null = null;
    let getupUntil = 0;
    let previewStep = 0;
    let previewUntil = 0;
    let disposed = false;

    const loader = new GLTFLoader();
    const lookNow = propsRef.current.look ?? DEFAULT_PET_LOOKS[kind];
    loader.load(
      modelUrl(kind, lookNow.dogBreed),
      (gltf) => {
        if (disposed) return;
        root = gltf.scene;
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        });
        placeModel(root);
        applyTint(root, propsRef.current.look ?? DEFAULT_PET_LOOKS[kind], kind, propsRef.current.mood === "dead", zones);
        facing.add(root);
        const headBone = bone(root, "head") ?? bone(root, "Head");
        if (headBone) {
          begEyes = makeBegEyes();
          root.updateMatrixWorld(true);
          const headScale = new THREE.Vector3();
          headBone.getWorldScale(headScale);
          const unit = Math.max(headScale.x, headScale.y, headScale.z, 0.0001);
          begEyes.scale.setScalar((kind === "bunny" ? 0.7 : 1) / unit);
          begEyes.position.multiplyScalar(1 / unit);
          headBone.add(begEyes);
        }
        mixer = new THREE.AnimationMixer(root);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          action.enabled = true;
          actions.set(clip.name, action);
        }
        const idle = actions.get(resolveClip(kind, "idle", actions));
        if (idle && mixer) {
          idle.play();
          mixer.update(0);
        }
        frameModel();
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
      frameModel();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (isPetDetailStudioOpen()) {
        frame = 0;
        return;
      }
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

      const yaw = FACE_YAW[drive.facing];
      const begging = overlay === "beg";
      if (begging) facing.rotation.y = yaw;
      else facing.rotation.y += (yaw - facing.rotation.y) * 0.18;
      const camX = fitDist * (begging ? 0.96 : 1);
      const camY = lookCenter.y + fitDist * (begging ? 0.02 : 0.06);
      if (begging) {
        baseCam.x = camX;
        baseCam.y = camY;
      } else {
        baseCam.x += (camX - baseCam.x) * 0.12;
        baseCam.y += (camY - baseCam.y) * 0.12;
      }
      lookTarget.copy(lookCenter);
      orbitOffset.set(baseCam.x, baseCam.y - lookCenter.y, baseCam.z);
      orbitOffset.applyAxisAngle(worldUp, orbit.yaw);
      orbitRight.crossVectors(orbitOffset, worldUp);
      if (orbitRight.lengthSq() > 1e-6) {
        orbitRight.normalize();
        orbitOffset.applyAxisAngle(orbitRight, orbit.pitch);
      }
      camera.position.copy(lookTarget).add(orbitOffset);
      camera.lookAt(lookTarget);
      if (begEyes) begEyes.visible = begging;
      heldBowl.visible = begging;
      heldBowl.scale.setScalar(HELD_BOWL_SCALE * (live.bowlLook?.scale ?? 1));

      if (mixer && root && actions.size) {
        const next = drive.clip;
        const boneEat = overlay === "eat" && kind === "cat";
        if (overlay !== "beg" && begHold) {
          restoreBegHold(begHold);
          begHold = null;
          const idle = actions.get(resolveClip(kind, "idle", actions));
          if (idle) idle.paused = false;
        }
        if (!boneEat && eatHold) {
          restoreBegHold(eatHold);
          eatHold = null;
          const idle = actions.get(resolveClip(kind, "idle", actions));
          if (idle) idle.paused = false;
        }
        if (overlay === "beg") {
          const idleName = resolveClip(kind, "idle", actions);
          const idle = actions.get(idleName);
          if (!begHold && idle) {
            for (const [name, action] of actions) {
              if (name === idleName) continue;
              action.stop();
            }
            idle.reset();
            idle.enabled = true;
            idle.paused = true;
            idle.setEffectiveTimeScale(1);
            idle.setEffectiveWeight(1);
            idle.time = 0.4;
            idle.play();
            current = idleName;
            mixer.update(0);
            begHold = captureBegHold(root);
          } else if (begHold) {
            restoreBegHold(begHold);
          }
        } else if (boneEat) {
          const idleName = resolveClip(kind, "idle", actions);
          const idle = actions.get(idleName);
          if (!eatHold && idle) {
            for (const [name, action] of actions) {
              if (name === idleName) continue;
              action.stop();
            }
            idle.reset();
            idle.enabled = true;
            idle.paused = true;
            idle.setEffectiveTimeScale(1);
            idle.setEffectiveWeight(1);
            idle.time = 0.35;
            idle.play();
            current = idleName;
            mixer.update(0);
            eatHold = captureHold(root, EAT_BONES);
          } else if (eatHold) {
            restoreBegHold(eatHold);
          }
        } else {
          const wanted: ClipName =
            overlay === "eat" || (live.eating && actions.has("eat")) ? "eat" : live.petting && kind === "dog" ? "act-cute" : next;
          const resolved = resolveClip(kind, wanted, actions);
          if (current !== resolved) {
            const incoming = actions.get(resolved);
            const outgoing = current ? actions.get(current) : undefined;
            if (incoming) {
              incoming.reset();
              incoming.paused = false;
              incoming.setEffectiveTimeScale(next === "run" ? 1.15 : 1);
              incoming.setEffectiveWeight(1);
              incoming.play();
              if (outgoing && outgoing !== incoming) incoming.crossFadeFrom(outgoing, 0.28, false);
            }
            current = resolved;
          }
          mixer.update(reduced ? 0 : dt);
        }

        const head = bone(root, "head");
        const neck = bone(root, "neck2");
        const jaw = bone(root, "jaw");
        const earL = bone(root, "ear.L");
        const earR = bone(root, "ear.R");
        const paw = bone(root, "frontUpr.L");
        const pawR = bone(root, "frontUpr.R");
        const tail = bone(root, "tail1");
        const rearUL = bone(root, "rearUpr.L");
        const rearLL = bone(root, "rearLwr.L");
        const t = now / 1000;
        facing.position.y = 0;

        if (overlay === "sit") {
          applySit(root);
          if (tail) tail.rotation.y += Math.sin(t * 1.6) * 0.12;
        } else if (overlay === "pet") {
          if (head) {
            head.rotation.z += Math.sin(t * 3.2) * 0.22;
            head.rotation.y += 0.35;
            head.rotation.x -= 0.08;
          }
          if (neck) neck.rotation.z += Math.sin(t * 3.2) * 0.1;
          if (earL) earL.rotation.z += 0.28;
          if (earR) earR.rotation.z -= 0.28;
          if (tail) tail.rotation.y += Math.sin(t * 7) * 0.5;
          applyLookAtUser(root, 0.85);
          facing.position.y = Math.sin(t * 4) * 0.01;
        } else if (overlay === "lick") {
          const lower = bone(root, "frontLwr.L");
          applySit(root);
          if (neck) neck.rotation.x += 1.15;
          if (head) {
            head.rotation.x += 0.7 + Math.sin(t * 9) * 0.06;
            head.rotation.y -= 0.35;
          }
          if (jaw) jaw.rotation.x += 0.12 + Math.abs(Math.sin(t * 11)) * 0.22;
          if (paw) {
            paw.rotation.x -= 1.15 + Math.sin(t * 8) * 0.08;
            paw.rotation.z -= 0.55;
          }
          if (lower) lower.rotation.x += 1.15;
          if (tail) tail.rotation.y += Math.sin(t * 2.4) * 0.1;
        } else if (overlay === "scratch") {
          const horse = bone(root, "rearHorselink.L");
          applySit(root);
          if (rearUL) rearUL.rotation.x += 2.05 + Math.sin(t * 14) * 0.22;
          if (rearLL) rearLL.rotation.x -= 0.15 + Math.sin(t * 14) * 0.12;
          if (horse) horse.rotation.x -= 0.7;
          if (head) head.rotation.z += 0.45;
          if (earL) earL.rotation.z -= 0.2;
          if (tail) tail.rotation.y += 0.3;
        } else if (overlay === "look") {
          applyLookAtUser(root, 1);
          if (paw) paw.rotation.z -= 0.2;
        } else if (boneEat) {
          applyEat(root, t);
          facing.position.y = -0.16;
        } else if (overlay === "sniff") {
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
          if (pawR) pawR.rotation.z += 0.08;
          if (head) head.rotation.y += 0.2;
        } else if (overlay === "getup") {
          if (head) head.rotation.x -= 0.15;
        } else if (overlay === "beg") {
          applyBeg(root, t);
          root.updateMatrixWorld(true);
          const footL = firstBone(root, ["frontFoot.L", "frontToe.L", "frontHorselink.L", "frontLeg.L_05", "FrontPaw_L"]);
          const footR = firstBone(root, ["frontFoot.R", "frontToe.R", "frontHorselink.R", "frontLeg.R_05", "FrontPaw_R"]);
          if (footL && footR) {
            const left = new THREE.Vector3();
            const right = new THREE.Vector3();
            footL.getWorldPosition(left);
            footR.getWorldPosition(right);
            heldBowl.position.copy(left).add(right).multiplyScalar(0.5);
            heldBowl.position.y += 0.03;
            heldBowl.position.x += 0.03;
          }
        }
      }
      applyFullness(facing, live.mood === "dead" ? 0 : (live.fullness ?? 0));
      zones.update(live.look ?? DEFAULT_PET_LOOKS[kind], live.mood === "dead");

      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(tick);
    };
    const resumePreview = () => {
      if (disposed || frame || isPetDetailStudioOpen()) return;
      last = performance.now();
      frame = window.requestAnimationFrame(tick);
    };
    window.addEventListener(PET_DETAIL_STUDIO_EVENT, resumePreview);
    frame = window.requestAnimationFrame(tick);

    const resetOrbit = () => {
      orbit.yaw = 0;
      orbit.pitch = 0;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      dragging = true;
      dragged = false;
      pointerId = event.pointerId;
      dragX = event.clientX;
      dragY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const dx = event.clientX - dragX;
      const dy = event.clientY - dragY;
      dragX = event.clientX;
      dragY = event.clientY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragged = true;
      orbit.yaw -= dx * 0.016;
      orbit.pitch = Math.min(0.72, Math.max(-0.38, orbit.pitch + dy * 0.01));
    };
    const endDrag = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      const wasDrag = dragged;
      dragging = false;
      pointerId = -1;
      dragged = false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (event.type !== "pointerup" || wasDrag) return;
      const now = performance.now();
      if (now - tapRef.current < 420) {
        resetOrbit();
        tapRef.current = 0;
      } else {
        tapRef.current = now;
      }
    };
    const onDoubleClick = () => {
      resetOrbit();
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("dblclick", onDoubleClick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener(PET_DETAIL_STUDIO_EVENT, resumePreview);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("dblclick", onDoubleClick);
      mixer?.stopAllAction();
      disposeBowlObject(scene);
      zones.dispose();
      renderer.dispose();
    };
  }, [look.catStyle, look.fur, look.pattern, look.dogBreed, props.kind, props.mood, bowlAppearance]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
      role="img"
      aria-label={`${props.label} Arrastrá para girarlo.`}
    />
  );
}
