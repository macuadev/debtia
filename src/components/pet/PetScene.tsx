"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  DEFAULT_PET_LOOKS,
  mixHex,
  shadeHex,
  type CatStyle,
  type PetKind,
  type PetLook,
  type PetMood,
} from "@/lib/pet";

export type PetSceneProps = {
  kind: PetKind;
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
  label: string;
};

type Anim = {
  walking: boolean;
  sitting: boolean;
  eating: boolean;
  petting: boolean;
  grabbing: boolean;
  happy: boolean;
  pleading: boolean;
  facing: "left" | "right";
  dead: boolean;
};

type Rig = {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[];
  lids: THREE.Mesh[];
  bowl: THREE.Group;
  kind: PetKind;
};

function color(hex: string) {
  return new THREE.Color(hex);
}

function furMaterial(hex: string, dead: boolean) {
  return new THREE.MeshStandardMaterial({
    color: color(dead ? "#8d8680" : hex),
    roughness: 0.72,
    metalness: 0.02,
  });
}

function sphere(radius: number, material: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addEye(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  iris: string,
  scale: number,
  dead: boolean,
  lids: THREE.Mesh[],
) {
  const eye = new THREE.Group();
  eye.position.set(x, y, z);
  const white = sphere(0.16 * scale, new THREE.MeshStandardMaterial({ color: "#f7f1ea", roughness: 0.28 }), 0, 0, 0, 1, 1.12, 0.72);
  const irisMesh = sphere(
    0.125 * scale,
    new THREE.MeshStandardMaterial({
      color: color(dead ? "#5c564f" : iris),
      roughness: 0.22,
      emissive: color(dead ? "#000000" : iris),
      emissiveIntensity: 0.12,
    }),
    0,
    -0.01 * scale,
    0.09 * scale,
    1,
    1.05,
    0.45,
  );
  const pupil = sphere(0.055 * scale, new THREE.MeshStandardMaterial({ color: "#120e0c", roughness: 0.2 }), 0, -0.01 * scale, 0.11 * scale, 0.72, 1.15, 0.35);
  const shine = sphere(0.035 * scale, new THREE.MeshBasicMaterial({ color: "#ffffff" }), -0.04 * scale, 0.05 * scale, 0.13 * scale);
  const lid = sphere(0.17 * scale, new THREE.MeshStandardMaterial({ color: "#c9844c", roughness: 0.7 }), 0, 0.02 * scale, 0.02 * scale, 1.05, 0.15, 0.8);
  lid.visible = false;
  eye.add(white, irisMesh, pupil, shine, lid);
  parent.add(eye);
  lids.push(lid);
  return eye;
}

function addLeg(parent: THREE.Group, x: number, z: number, fur: THREE.Material, length: number, thick: number) {
  const hip = new THREE.Group();
  hip.position.set(x, length, z);
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(thick, length * 0.42, 6, 12), fur);
  upper.position.y = -length * 0.28;
  upper.castShadow = true;
  const lower = new THREE.Group();
  lower.position.y = -length * 0.52;
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(thick * 0.82, length * 0.38, 6, 12), fur);
  shin.position.y = -length * 0.22;
  shin.castShadow = true;
  const paw = sphere(thick * 1.15, fur, 0.02, -length * 0.48, 0.03, 1.15, 0.7, 1.35);
  lower.add(shin, paw);
  hip.add(upper, lower);
  parent.add(hip);
  return hip;
}

function buildPet(kind: PetKind, look: PetLook, dead: boolean, pleading: boolean): Rig {
  const furHex = dead ? "#8d8680" : look.fur;
  const style: CatStyle = look.catStyle;
  const bodyHex = kind === "cat" && style === "siames" ? mixHex(furHex, "#fff8ef", 0.62) : furHex;
  const pointHex = shadeHex(furHex, -0.46);
  const bellyHex = mixHex(bodyHex, "#fff6ea", 0.4);
  const fur = furMaterial(bodyHex, dead);
  const shade = furMaterial(shadeHex(bodyHex, -0.22), dead);
  const belly = furMaterial(bellyHex, dead);
  const point = furMaterial(kind === "cat" && style === "siames" ? pointHex : shadeHex(bodyHex, -0.28), dead);
  const paw = furMaterial(kind === "cat" && style === "esmoquin" ? "#f7f4ef" : kind === "cat" && style === "siames" ? pointHex : bodyHex, dead);

  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const tail = new THREE.Group();
  const legs: THREE.Group[] = [];
  const lids: THREE.Mesh[] = [];
  const bowl = new THREE.Group();
  root.add(body);

  if (kind === "bunny") {
    body.add(sphere(0.42, fur, 0, 0.62, 0, 1.25, 0.95, 1));
    body.add(sphere(0.28, belly, 0.08, 0.5, 0.16, 1.1, 0.7, 0.7));
    body.add(sphere(0.16, belly, -0.42, 0.58, 0, 1, 0.9, 0.9));
    head.position.set(0.42, 0.95, 0);
    head.add(sphere(0.3, fur, 0, 0, 0, 1, 0.95, 0.92));
    const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.42, 6, 12), fur);
    const earR = earL.clone();
    earL.position.set(-0.06, 0.42, 0.08);
    earR.position.set(0.1, 0.46, -0.02);
    const inner = furMaterial(mixHex(furHex, "#f3c2b4", 0.55), dead);
    const earInL = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.3, 4, 8), inner);
    const earInR = earInL.clone();
    earInL.position.copy(earL.position);
    earInR.position.copy(earR.position);
    earInL.position.z += 0.03;
    earInR.position.z += 0.03;
    head.add(earL, earR, earInL, earInR);
    addEye(head, 0.26, 0.06, 0.11, look.eyes, 0.95, dead, lids);
    addEye(head, 0.26, 0.06, -0.1, look.eyes, 0.88, dead, lids);
    head.add(sphere(0.05, furMaterial("#e39aaa", dead), 0.28, -0.06, 0.04, 1.1, 0.7, 0.8));
    legs.push(addLeg(body, -0.18, 0.16, shade, 0.42, 0.09));
    legs.push(addLeg(body, -0.16, -0.16, fur, 0.42, 0.09));
    legs.push(addLeg(body, 0.22, 0.12, shade, 0.38, 0.06));
    legs.push(addLeg(body, 0.26, -0.1, fur, 0.38, 0.06));
  } else if (kind === "dog") {
    body.add(sphere(0.4, fur, -0.05, 0.62, 0, 1.45, 0.95, 0.95));
    body.add(sphere(0.26, belly, 0.02, 0.48, 0.12, 1.3, 0.65, 0.7));
    head.position.set(0.52, 0.86, 0);
    head.add(sphere(0.3, fur, 0, 0.02, 0, 1.05, 0.95, 0.95));
    head.add(sphere(0.16, belly, 0.26, -0.08, 0, 1.35, 0.75, 0.8));
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 6, 10), shade);
    const ear2 = ear.clone();
    ear.position.set(-0.02, -0.02, 0.26);
    ear.rotation.z = 0.5;
    ear2.position.set(-0.02, -0.02, -0.26);
    ear2.rotation.z = 0.5;
    head.add(ear, ear2);
    addEye(head, 0.24, 0.09, 0.12, look.eyes, 1, dead, lids);
    addEye(head, 0.24, 0.09, -0.11, look.eyes, 0.92, dead, lids);
    head.add(sphere(0.06, furMaterial("#2a211c", dead), 0.46, -0.06, 0, 1.1, 0.8, 0.9));
    tail.position.set(-0.58, 0.78, 0);
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 6, 10), shade);
    tailMesh.rotation.z = 0.9;
    tailMesh.position.set(-0.12, 0.12, 0);
    tail.add(tailMesh);
    body.add(tail);
    legs.push(addLeg(body, -0.28, 0.16, shade, 0.46, 0.075));
    legs.push(addLeg(body, -0.26, -0.16, shade, 0.46, 0.075));
    legs.push(addLeg(body, 0.28, 0.16, fur, 0.46, 0.07));
    legs.push(addLeg(body, 0.3, -0.16, fur, 0.46, 0.07));
  } else {
    const fluffy = style === "esponjoso";
    body.add(sphere(fluffy ? 0.46 : 0.4, fur, -0.04, 0.58, 0, 1.4, fluffy ? 1.05 : 0.92, 0.95));
    body.add(sphere(0.24, kind === "cat" && style === "esmoquin" ? furMaterial("#f7f4ef", dead) : belly, 0.04, 0.46, 0.14, 1.2, 0.62, 0.65));
    if (style === "atigrado") {
      const stripe = furMaterial(shadeHex(furHex, -0.38), dead);
      for (let i = 0; i < 4; i += 1) body.add(sphere(0.08, stripe, -0.22 + i * 0.14, 0.78, 0, 0.45, 1.1, 1.15));
    }
    if (style === "carey") {
      body.add(sphere(0.16, furMaterial(mixHex(furHex, "#fff8ef", 0.62), dead), -0.16, 0.62, 0.22));
      body.add(sphere(0.14, point, 0.08, 0.7, -0.18));
    }
    head.position.set(0.48, 0.9, 0);
    head.add(sphere(fluffy ? 0.36 : 0.32, style === "siames" ? point : fur, 0, 0.02, 0, 1, 0.95, 0.95));
    if (fluffy) {
      head.add(sphere(0.16, fur, -0.16, -0.08, 0.2));
      head.add(sphere(0.16, fur, -0.16, -0.08, -0.2));
    }
    const earMat = style === "siames" ? point : shade;
    const earGeo = new THREE.ConeGeometry(0.12, 0.28, 12);
    const earL = new THREE.Mesh(earGeo, earMat);
    const earR = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.02, 0.32, 0.16);
    earR.position.set(-0.02, 0.32, -0.16);
    const inner = furMaterial(mixHex(furHex, "#f3c2b4", 0.55), dead);
    const inL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 10), inner);
    const inR = inL.clone();
    inL.position.set(-0.01, 0.3, 0.16);
    inR.position.set(-0.01, 0.3, -0.16);
    head.add(earL, earR, inL, inR);
    const eyeScale = pleading ? 1.7 : 1.05;
    addEye(head, 0.26, 0.07, 0.13, look.eyes, eyeScale, dead, lids);
    addEye(head, 0.26, 0.07, -0.13, look.eyes, eyeScale, dead, lids);
    head.add(sphere(0.12, furMaterial(style === "esmoquin" || style === "siames" ? mixHex(furHex, "#fff8ef", 0.62) : bellyHex, dead), 0.24, -0.1, 0, 1, 0.7, 0.9));
    head.add(sphere(0.045, furMaterial("#d9786c", dead), 0.34, -0.08, 0, 1, 0.7, 0.8));
    tail.position.set(-0.52, 0.7, 0);
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(fluffy ? 0.07 : 0.05, 0.55, 6, 10), style === "siames" ? point : shade);
    tailMesh.rotation.z = -0.8;
    tailMesh.position.set(-0.16, 0.22, 0);
    tail.add(tailMesh);
    body.add(tail);
    legs.push(addLeg(body, -0.26, 0.15, paw, 0.42, 0.065));
    legs.push(addLeg(body, -0.24, -0.15, paw, 0.42, 0.065));
    legs.push(addLeg(body, 0.26, 0.14, paw, 0.42, 0.06));
    legs.push(addLeg(body, 0.28, -0.14, paw, 0.42, 0.06));
  }

  body.add(head);

  const bowlMat = new THREE.MeshStandardMaterial({ color: "#c9844a", roughness: 0.55 });
  const foodMat = new THREE.MeshStandardMaterial({ color: "#8a5a32", roughness: 0.7 });
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.08, 24), bowlMat);
  const food = sphere(0.05, foodMat, -0.04, 0.05, 0.02);
  const food2 = sphere(0.045, foodMat, 0.05, 0.05, -0.02);
  bowl.add(dish, food, food2);
  bowl.position.set(0.7, 0.46, 0);
  bowl.visible = pleading && kind === "cat";
  root.add(bowl);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return { root, body, head, tail, legs, lids, bowl, kind };
}

function animate(rig: Rig, time: number, anim: Anim) {
  const t = time / 1000;
  const face = anim.pleading ? 0 : anim.facing === "left" ? Math.PI + 0.7 : 0.7;
  rig.root.rotation.y += (face - rig.root.rotation.y) * 0.18;

  let bounce = Math.sin(t * 2.2) * 0.015;
  if (anim.happy) bounce = Math.sin(t * 5) * 0.03;
  if (anim.walking && rig.kind === "bunny") bounce = Math.abs(Math.sin(t * 8)) * 0.16;
  else if (anim.walking) bounce = Math.abs(Math.sin(t * 9)) * 0.035;
  if (anim.eating) bounce = Math.sin(t * 10) * 0.02;
  if (anim.petting) bounce = Math.sin(t * 12) * 0.02;
  rig.body.position.y = bounce;
  rig.body.rotation.z = anim.petting ? Math.sin(t * 12) * 0.08 : anim.grabbing ? 0.18 : 0;
  rig.body.rotation.x = anim.dead ? 0.9 : anim.sitting ? 0.12 : 0;
  rig.body.position.y += anim.sitting ? -0.08 : 0;
  if (anim.dead) rig.body.rotation.z = 1.15;

  rig.head.rotation.x = anim.eating || anim.grabbing ? 0.45 : anim.pleading ? -0.05 : 0.02;
  rig.head.rotation.y = anim.pleading ? 0.15 : 0;
  rig.head.position.y = (rig.kind === "bunny" ? 0.95 : rig.kind === "dog" ? 0.86 : 0.9) + (anim.pleading ? 0.04 : 0);

  rig.legs.forEach((leg, index) => {
    const phase = t * (rig.kind === "bunny" ? 8 : 9) + index * 1.4;
    if (anim.walking && !anim.sitting && !anim.dead) {
      leg.rotation.z = Math.sin(phase) * (rig.kind === "bunny" ? 0.55 : 0.45);
    } else if (anim.sitting) {
      leg.rotation.z = index < 2 ? 0.9 : 0.35;
    } else {
      leg.rotation.z *= 0.8;
    }
  });

  if (rig.tail) {
    const wag = rig.kind === "dog" ? Math.sin(t * 14) * 0.45 : Math.sin(t * 2.4) * 0.25;
    rig.tail.rotation.y = anim.dead ? 0 : wag;
  }

  const blink = !anim.dead && Math.sin(t * 1.7) > 0.96;
  rig.lids.forEach((lid) => {
    lid.visible = blink || anim.dead;
  });
  rig.bowl.visible = anim.pleading && rig.kind === "cat" && !anim.dead;
}

export function PetScene(props: PetSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<Anim>({
    walking: false,
    sitting: false,
    eating: false,
    petting: false,
    grabbing: false,
    happy: false,
    pleading: false,
    facing: "right",
    dead: false,
  });
  const look = props.look ?? DEFAULT_PET_LOOKS[props.kind];
  animRef.current = {
    walking: Boolean(props.walking) && props.mood !== "dead",
    sitting: Boolean(props.sitting),
    eating: Boolean(props.eating),
    petting: Boolean(props.petting),
    grabbing: Boolean(props.grabbing),
    happy: Boolean(props.happy),
    pleading: Boolean(props.pleading) && props.kind === "cat" && props.mood !== "dead",
    facing: props.facing ?? "right",
    dead: props.mood === "dead",
  };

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
    renderer.shadowMap.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
    if (props.pleading && props.kind === "cat") {
      camera.position.set(4.6, 1.45, 0.15);
      camera.lookAt(0.25, 0.58, 0);
    } else {
      camera.position.set(2.3, 1.35, 3.1);
      camera.lookAt(0.05, 0.68, 0);
    }

    scene.add(new THREE.HemisphereLight("#fff6ea", "#3a2a22", 1.15));
    const key = new THREE.DirectionalLight("#fff4e4", 2.1);
    key.position.set(2.4, 4.2, 3.2);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.DirectionalLight("#9ec4ff", 0.55);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 28),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.01;
    ground.receiveShadow = true;
    scene.add(ground);

    const rig = buildPet(props.kind, look, props.mood === "dead", Boolean(props.pleading));
    scene.add(rig.root);

    const resize = () => {
      const width = canvas.clientWidth || 160;
      const height = canvas.clientHeight || 112;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let frame = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = (time: number) => {
      animate(rig, reduced ? 0 : time, animRef.current);
      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frame);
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
  }, [look.catStyle, look.eyes, look.fur, props.kind, props.mood, props.pleading]);

  return <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={props.label} />;
}
