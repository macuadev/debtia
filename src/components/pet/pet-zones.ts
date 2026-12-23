import * as THREE from "three";
import type { PetLook } from "@/lib/pet";

// The GLBs have a single mesh per animal (named after the breed), so body zones come from
// joint names plus skin weights instead of mesh names.
const EAR_JOINT = /^(ik_?)?ear/i;
const LEG_JOINT = /^(ik_?)?(front|rear|back)/i;
const HEAD_JOINT = /^(ik_?)?(head|neck|jaw)/i;
const TAIL_JOINT = /^tail/i;
const TORSO_JOINT = /^(root|hips|chest|(ik_?)?spine)/i;

const SADDLE_ANGLE = THREE.MathUtils.degToRad(80);
/** Half angle around the spine covered by the back drawing: the top plus both upper flanks. */
const DRAW_ANGLE = THREE.MathUtils.degToRad(110);

type Weights = {
  ears: Float32Array;
  legs: Float32Array;
  head: Float32Array;
  tail: Float32Array;
  torso: Float32Array;
};

type Frame = {
  up: THREE.Vector3;
  forward: THREE.Vector3;
  ground: number;
  spineHeight: number;
  rear: number;
  front: number;
};

export type PetZoneUniforms = {
  uPetBack: { value: THREE.Color };
  uPetEars: { value: THREE.Color };
  uPetPaws: { value: THREE.Color };
  uPetHead: { value: THREE.Color };
  uPetTail: { value: THREE.Color };
  uPetBody: { value: THREE.Color };
  uPetOn: { value: THREE.Vector3 };
  uPetPartsOn: { value: THREE.Vector3 };
  uPetDrawing: { value: THREE.Texture };
  uPetDrawingOn: { value: number };
  uPetFace: { value: THREE.Texture };
  uPetFaceOn: { value: number };
  uPetDetail: { value: THREE.Texture };
  uPetDetailOn: { value: number };
};

function emptyWeights(count: number): Weights {
  return {
    ears: new Float32Array(count),
    legs: new Float32Array(count),
    head: new Float32Array(count),
    tail: new Float32Array(count),
    torso: new Float32Array(count),
  };
}

function dominantAxis(v: THREE.Vector3) {
  const abs = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
  const index = abs.indexOf(Math.max(...abs));
  return new THREE.Vector3().setComponent(index, Math.sign(v.getComponent(index)) || 1);
}

function percentile(values: number[], t: number) {
  if (!values.length) return 0;
  values.sort((a, b) => a - b);
  return values[Math.round((values.length - 1) * t)];
}

function average(points: THREE.Vector3[]) {
  const sum = new THREE.Vector3();
  for (const point of points) sum.add(point);
  return sum.divideScalar(Math.max(1, points.length));
}

function skinData(mesh: THREE.SkinnedMesh): { weights: Weights; frame: Frame } | null {
  const position = mesh.geometry.getAttribute("position");
  const joints = mesh.geometry.getAttribute("skinIndex");
  const skin = mesh.geometry.getAttribute("skinWeight");
  if (!joints || !skin) return null;
  const names = mesh.skeleton.bones.map((item) => item.name);
  const toGeometry = mesh.bindMatrix.clone().invert();
  // Bind pose joint positions, in the same space as the vertex positions.
  const rest = mesh.skeleton.boneInverses.map((inverse) =>
    new THREE.Vector3().setFromMatrixPosition(toGeometry.clone().multiply(inverse.clone().invert())),
  );
  const at = (pattern: RegExp) => rest.filter((_, index) => pattern.test(names[index]));

  const head = at(/^head$/i)[0];
  const hips = at(/^hips$/i)[0];
  const spine = at(/^spine2?$/i)[0];
  const feet = at(/(foot|toe|paw|horselink)/i);
  const tail = at(TAIL_JOINT);
  const neck = at(/^neck/i);
  if (!head || !hips || !spine || !feet.length || !tail.length || !neck.length) return null;

  const up = dominantAxis(spine.clone().sub(average(feet)));
  const ahead = head.clone().sub(hips);
  ahead.addScaledVector(up, -ahead.dot(up));
  const forward = dominantAxis(ahead);
  const along = (point: THREE.Vector3) => point.dot(forward);

  const weights = emptyWeights(position.count);
  const groups = names.map((name) => {
    if (EAR_JOINT.test(name)) return weights.ears;
    if (LEG_JOINT.test(name)) return weights.legs;
    if (HEAD_JOINT.test(name)) return weights.head;
    if (TAIL_JOINT.test(name)) return weights.tail;
    if (TORSO_JOINT.test(name)) return weights.torso;
    return null;
  });
  let ground = Infinity;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    ground = Math.min(ground, vertex.fromBufferAttribute(position, i).dot(up));
    for (let k = 0; k < 4; k++) {
      const group = groups[joints.getComponent(i, k)];
      if (group) group[i] += skin.getComponent(i, k);
    }
  }

  if (!names.some((name) => EAR_JOINT.test(name))) guessEars(position, weights, head, up, forward);

  return {
    weights,
    frame: {
      up,
      forward,
      ground,
      spineHeight: spine.dot(up) - ground,
      rear: Math.max(...tail.map(along)),
      front: Math.max(...[...at(/^(chest|clavicle)/i), ...neck.slice(0, 1)].map(along)),
    },
  };
}

/** Rigs without ear joints (the labrador): ears are the outer sides of the head, behind the head joint. */
function guessEars(
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  weights: Weights,
  head: THREE.Vector3,
  up: THREE.Vector3,
  forward: THREE.Vector3,
) {
  const right = new THREE.Vector3().crossVectors(forward, up);
  const vertex = new THREE.Vector3();
  const sides: number[] = [];
  for (let i = 0; i < position.count; i++) {
    if (weights.head[i] < 0.5) continue;
    sides.push(Math.abs(vertex.fromBufferAttribute(position, i).sub(head).dot(right)));
  }
  const half = percentile(sides, 0.98);
  if (half <= 0) return;
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).sub(head);
    const side = THREE.MathUtils.smoothstep(Math.abs(vertex.dot(right)), half * 0.6, half * 0.72);
    const ahead = vertex.dot(forward);
    const behind = 1 - THREE.MathUtils.smoothstep(ahead, 0, half * 0.2);
    const neck = THREE.MathUtils.smoothstep(ahead, -half * 1.15, -half * 0.9);
    const height = THREE.MathUtils.smoothstep(vertex.dot(up), -half * 1.1, -half * 0.8);
    weights.ears[i] = weights.head[i] * side * behind * neck * height;
  }
}

/** Fallback for meshes without a usable skeleton: assumes y up and the head toward +z. */
function boundsData(geometry: THREE.BufferGeometry): { weights: Weights; frame: Frame } {
  const position = geometry.getAttribute("position");
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const size = box.getSize(new THREE.Vector3());
  const weights = emptyWeights(position.count);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i).sub(box.min).divide(size);
    const front = vertex.z > 0.72;
    if (front && vertex.y > 0.84) weights.ears[i] = 1;
    else if (front && vertex.y > 0.5) weights.head[i] = 1;
    else if (vertex.y < 0.45) weights.legs[i] = 1;
    else weights.torso[i] = 1;
  }
  return {
    weights,
    frame: {
      up: new THREE.Vector3(0, 1, 0),
      forward: new THREE.Vector3(0, 0, 1),
      ground: box.min.y,
      spineHeight: size.y * 0.6,
      rear: box.min.z + size.z * 0.15,
      front: box.min.z + size.z * 0.75,
    },
  };
}

/**
 * Stores per vertex `petZone` (ears, paws, back), `petBack` (drawing u, v, strength),
 * and `petFace` (portrait u, v, strength on the front of the head).
 * All are read before skinning, so they follow the animation.
 */
function bakeZones(mesh: THREE.Mesh) {
  const geometry = mesh.geometry;
  if (geometry.getAttribute("petZone") && geometry.getAttribute("petParts") && geometry.getAttribute("petFace")) return;
  const skinned = mesh as THREE.SkinnedMesh;
  const { weights, frame } = (skinned.isSkinnedMesh ? skinData(skinned) : null) ?? boundsData(geometry);
  const position = geometry.getAttribute("position");
  const right = new THREE.Vector3().crossVectors(frame.forward, frame.up);
  const length = Math.max(frame.front - frame.rear, 1e-6);

  const vertex = new THREE.Vector3();
  const heights: number[] = [];
  const sides: number[] = [];
  const headPoints: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    const u = (vertex.dot(frame.forward) - frame.rear) / length;
    if (weights.head[i] > 0.45) headPoints.push(vertex.clone());
    if (weights.torso[i] < 0.5 || u < 0.15 || u > 0.85) continue;
    heights.push(vertex.dot(frame.up));
    sides.push(vertex.dot(right));
  }
  const centerUp = (percentile(heights, 0.02) + percentile(heights, 0.98)) / 2;
  const centerSide = percentile(sides, 0.5);
  const headCenter = average(headPoints.length ? headPoints : [new THREE.Vector3()]);
  const headSpans: number[] = [];
  for (const point of headPoints) {
    const local = point.clone().sub(headCenter);
    headSpans.push(Math.hypot(local.dot(right), local.dot(frame.up)));
  }
  const faceRadius = Math.max(percentile(headSpans, 0.86), 1e-4);

  const zone = new Float32Array(position.count * 3);
  const parts = new Float32Array(position.count * 3);
  const back = new Float32Array(position.count * 3);
  const face = new Float32Array(position.count * 3);
  const { smoothstep, clamp } = THREE.MathUtils;
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    const height = (vertex.dot(frame.up) - frame.ground) / Math.max(frame.spineHeight, 1e-6);
    const u = (vertex.dot(frame.forward) - frame.rear) / length;
    const angle = Math.atan2(vertex.dot(right) - centerSide, vertex.dot(frame.up) - centerUp);
    const trunk = clamp(1 - weights.head[i] - weights.tail[i] - weights.ears[i], 0, 1);
    const body = trunk * smoothstep(u, 0, 0.08) * (1 - smoothstep(u, 0.92, 1));
    zone[i * 3] = smoothstep(weights.ears[i], 0.3, 0.7);
    zone[i * 3 + 1] = clamp(weights.legs[i], 0, 1) * (1 - smoothstep(height, 0.15, 0.24));
    zone[i * 3 + 2] = body * (1 - smoothstep(Math.abs(angle), SADDLE_ANGLE - 0.2, SADDLE_ANGLE));
    parts[i * 3] = clamp(weights.head[i] * (1 - weights.ears[i]), 0, 1);
    parts[i * 3 + 1] = clamp(weights.tail[i], 0, 1);
    parts[i * 3 + 2] = body * smoothstep(Math.abs(angle), SADDLE_ANGLE - 0.35, SADDLE_ANGLE + 0.15);
    back[i * 3] = u;
    back[i * 3 + 1] = 0.5 + angle / (2 * DRAW_ANGLE);
    back[i * 3 + 2] = body * (1 - smoothstep(Math.abs(angle), DRAW_ANGLE - 0.15, DRAW_ANGLE));

    const local = vertex.clone().sub(headCenter);
    const side = local.dot(right) / faceRadius;
    const lift = local.dot(frame.up) / faceRadius;
    const ahead = local.dot(frame.forward) / faceRadius;
    const onFace = clamp(weights.head[i] * (1 - weights.ears[i]), 0, 1);
    const front = smoothstep(ahead, -0.05, 0.12);
    const disk = 1 - smoothstep(Math.hypot(side, lift), 0.78, 1.05);
    face[i * 3] = clamp(0.5 + side * 0.52, 0, 1);
    face[i * 3 + 1] = clamp(0.52 - lift * 0.52, 0, 1);
    face[i * 3 + 2] = onFace * front * disk;
  }
  geometry.setAttribute("petZone", new THREE.BufferAttribute(zone, 3));
  geometry.setAttribute("petParts", new THREE.BufferAttribute(parts, 3));
  geometry.setAttribute("petBack", new THREE.BufferAttribute(back, 3));
  geometry.setAttribute("petFace", new THREE.BufferAttribute(face, 3));
}

/** Average linear luminance of the fur texture, so a zone color keeps the fur shading without turning muddy. */
function meanLuma(map: THREE.Texture | null, uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined) {
  const image = map?.image as CanvasImageSource | undefined;
  if (!image || !uv) return 1;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 1;
  ctx.drawImage(image, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  const color = new THREE.Color();
  const step = Math.max(1, Math.floor(uv.count / 4000));
  let sum = 0;
  let count = 0;
  for (let i = 0; i < uv.count; i += step) {
    const x = Math.floor(THREE.MathUtils.euclideanModulo(uv.getX(i), 1) * (size - 1));
    const y = Math.floor(THREE.MathUtils.euclideanModulo(uv.getY(i), 1) * (size - 1));
    const at = (y * size + x) * 4;
    color.setRGB(data[at] / 255, data[at + 1] / 255, data[at + 2] / 255, THREE.SRGBColorSpace);
    sum += color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
    count += 1;
  }
  return count ? Math.max(0.02, sum / count) : 1;
}

function blankTexture() {
  const texture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

/** Zone colors and drawing shared by every material of one scene; updating them needs no model reload. */
export function createPetZones() {
  const blank = blankTexture();
  const uniforms: PetZoneUniforms = {
    uPetBack: { value: new THREE.Color() },
    uPetEars: { value: new THREE.Color() },
    uPetPaws: { value: new THREE.Color() },
    uPetHead: { value: new THREE.Color() },
    uPetTail: { value: new THREE.Color() },
    uPetBody: { value: new THREE.Color() },
    uPetOn: { value: new THREE.Vector3() },
    uPetPartsOn: { value: new THREE.Vector3() },
    uPetDrawing: { value: blank },
    uPetDrawingOn: { value: 0 },
    uPetFace: { value: blank },
    uPetFaceOn: { value: 0 },
    uPetDetail: { value: blank },
    uPetDetailOn: { value: 0 },
  };
  let applied = "";
  let wantedDrawing = "";
  let wantedFace = "";
  let wantedDetail = "";
  let previewCanvas: HTMLCanvasElement | null = null;

  const slotState = (slot: "drawing" | "face" | "detail") => {
    if (slot === "drawing") {
      return {
        wanted: () => wantedDrawing,
        setWanted: (value: string) => {
          wantedDrawing = value;
        },
        texture: uniforms.uPetDrawing,
        on: uniforms.uPetDrawingOn,
      };
    }
    if (slot === "face") {
      return {
        wanted: () => wantedFace,
        setWanted: (value: string) => {
          wantedFace = value;
        },
        texture: uniforms.uPetFace,
        on: uniforms.uPetFaceOn,
      };
    }
    return {
      wanted: () => wantedDetail,
      setWanted: (value: string) => {
        wantedDetail = value;
      },
      texture: uniforms.uPetDetail,
      on: uniforms.uPetDetailOn,
    };
  };

  const dropSlot = (slot: "drawing" | "face" | "detail") => {
    const state = slotState(slot);
    if (state.texture.value !== blank) state.texture.value.dispose();
    state.texture.value = blank;
    state.on.value = 0;
  };

  const loadSlot = (slot: "drawing" | "face" | "detail", dataUrl: string) => {
    const state = slotState(slot);
    if (dataUrl === state.wanted()) return;
    state.setWanted(dataUrl);
    if (!dataUrl) {
      dropSlot(slot);
      return;
    }
    const image = new Image();
    image.onload = () => {
      if (state.wanted() !== dataUrl) return;
      dropSlot(slot);
      const texture = new THREE.Texture(image);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.flipY = false;
      texture.needsUpdate = true;
      state.texture.value = texture;
      state.on.value = 1;
    };
    image.src = dataUrl;
  };

  return {
    update(look: PetLook, dead: boolean) {
      const zones = dead ? {} : (look.zones ?? {});
      const drawing = dead ? "" : (look.drawing ?? "");
      const face = dead ? "" : (look.face ?? "");
      const detail = dead ? "" : (look.detail ?? "");
      loadSlot("drawing", drawing);
      loadSlot("face", face);
      if (!previewCanvas) loadSlot("detail", detail);
      const key = `${zones.back ?? ""}|${zones.ears ?? ""}|${zones.paws ?? ""}|${zones.head ?? ""}|${zones.tail ?? ""}|${zones.body ?? ""}`;
      if (key === applied) return;
      applied = key;
      if (zones.back) uniforms.uPetBack.value.set(zones.back);
      if (zones.ears) uniforms.uPetEars.value.set(zones.ears);
      if (zones.paws) uniforms.uPetPaws.value.set(zones.paws);
      if (zones.head) uniforms.uPetHead.value.set(zones.head);
      if (zones.tail) uniforms.uPetTail.value.set(zones.tail);
      if (zones.body) uniforms.uPetBody.value.set(zones.body);
      uniforms.uPetOn.value.set(zones.back ? 1 : 0, zones.ears ? 1 : 0, zones.paws ? 1 : 0);
      uniforms.uPetPartsOn.value.set(zones.head ? 1 : 0, zones.tail ? 1 : 0, zones.body ? 1 : 0);
    },

    /** Adds the zone layer to a material, keeping any shader patch it already has. */
    apply(mesh: THREE.Mesh, material: THREE.MeshStandardMaterial) {
      bakeZones(mesh);
      const luma = meanLuma(material.map, mesh.geometry.getAttribute("uv"));
      const previous = material.onBeforeCompile;
      const previousKey = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        previous.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms, { uPetLuma: { value: luma } });
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nattribute vec3 petZone;\nattribute vec3 petParts;\nattribute vec3 petBack;\nattribute vec3 petFace;\nvarying vec3 vPetZone;\nvarying vec3 vPetParts;\nvarying vec3 vPetBack;\nvarying vec3 vPetFace;\nvarying vec2 vPetUv;",
          )
          .replace(
            "#include <begin_vertex>",
            // Three r163+ always declares `uv`; USE_UV is no longer defined.
            "#include <begin_vertex>\nvPetZone = petZone;\nvPetParts = petParts;\nvPetBack = petBack;\nvPetFace = petFace;\nvPetUv = uv;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 vPetZone;
varying vec3 vPetParts;
varying vec3 vPetBack;
varying vec3 vPetFace;
varying vec2 vPetUv;
uniform vec3 uPetBack;
uniform vec3 uPetEars;
uniform vec3 uPetPaws;
uniform vec3 uPetHead;
uniform vec3 uPetTail;
uniform vec3 uPetBody;
uniform vec3 uPetOn;
uniform vec3 uPetPartsOn;
uniform float uPetLuma;
uniform sampler2D uPetDrawing;
uniform float uPetDrawingOn;
uniform sampler2D uPetFace;
uniform float uPetFaceOn;
uniform sampler2D uPetDetail;
uniform float uPetDetailOn;`,
          )
          // Measured before the fur pattern so zone colors are not blotched by it.
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
vec3 petLumaWeights = vec3(0.2126, 0.7152, 0.0722);
float petShade = clamp(dot(diffuseColor.rgb, petLumaWeights) / max(dot(diffuse, petLumaWeights) * uPetLuma, 0.001), 0.35, 1.4);`,
          )
          .replace(
            "#include <alphamap_fragment>",
            `diffuseColor.rgb = mix(diffuseColor.rgb, uPetBack * petShade, uPetOn.x * vPetZone.z);
diffuseColor.rgb = mix(diffuseColor.rgb, uPetEars * petShade, uPetOn.y * vPetZone.x);
diffuseColor.rgb = mix(diffuseColor.rgb, uPetPaws * petShade, uPetOn.z * vPetZone.y);
diffuseColor.rgb = mix(diffuseColor.rgb, uPetHead * petShade, uPetPartsOn.x * vPetParts.x);
diffuseColor.rgb = mix(diffuseColor.rgb, uPetTail * petShade, uPetPartsOn.y * vPetParts.y);
diffuseColor.rgb = mix(diffuseColor.rgb, uPetBody * petShade, uPetPartsOn.z * vPetParts.z);
if (uPetDrawingOn > 0.5) {
  vec4 petInk = texture2D(uPetDrawing, vPetBack.xy);
  diffuseColor.rgb = mix(diffuseColor.rgb, petInk.rgb * mix(1.0, petShade, 0.3), petInk.a * vPetBack.z);
}
if (uPetFaceOn > 0.5) {
  vec4 petPortrait = texture2D(uPetFace, vPetFace.xy);
  diffuseColor.rgb = mix(diffuseColor.rgb, petPortrait.rgb, petPortrait.a * vPetFace.z);
}
if (uPetDetailOn > 0.5) {
  vec4 petDetail = texture2D(uPetDetail, vPetUv);
  float baseLuma = dot(diffuseColor.rgb, petLumaWeights);
  float shade = clamp(baseLuma / max(uPetLuma, 0.001), 0.38, 1.25);
  vec3 bodyCoat = petDetail.rgb * shade;
  // The face stays a cat face. Paint may recolor it, including the eyes, while the marks stay.
  float faceLock = clamp(vPetFace.z, 0.0, 1.0);
  float paintLuma = max(dot(petDetail.rgb, petLumaWeights), 0.08);
  vec3 faceCoat = petDetail.rgb * clamp(baseLuma / paintLuma, 0.16, 1.55);
  float faceDark = faceLock * smoothstep(0.34, 0.08, baseLuma);
  faceCoat = mix(faceCoat, diffuseColor.rgb, faceDark * 0.8);
  vec3 coat = mix(bodyCoat, faceCoat, faceLock);
  diffuseColor.rgb = mix(diffuseColor.rgb, coat, petDetail.a);
}
#include <alphamap_fragment>`,
          );
      };
      material.customProgramCacheKey = () => `${previousKey}-zones-parts-face-detail-shade`;
      material.needsUpdate = true;
    },

    previewDetail(canvas: HTMLCanvasElement | null) {
      previewCanvas = canvas;
      if (!canvas) {
        dropSlot("detail");
        wantedDetail = "";
        return;
      }
      const current = uniforms.uPetDetail.value;
      if (!(current instanceof THREE.CanvasTexture) || current.image !== canvas) {
        if (current !== blank) current.dispose();
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        uniforms.uPetDetail.value = texture;
      }
      uniforms.uPetDetail.value.needsUpdate = true;
      uniforms.uPetDetailOn.value = 1;
    },

    dispose() {
      wantedDrawing = "";
      wantedFace = "";
      wantedDetail = "";
      previewCanvas = null;
      dropSlot("drawing");
      dropSlot("face");
      dropSlot("detail");
      blank.dispose();
    },
  };
}

export type PetZoneLayer = ReturnType<typeof createPetZones>;
