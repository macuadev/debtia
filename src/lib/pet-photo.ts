import type { CatStyle, DogBreed, PetKind, PetLook, PetPattern, PetZones } from "@/lib/pet";

const MAX_EDGE = 480;
const FACE_SIZE = 160;
const SAMPLE_STEP = 4;

export type PetPhotoAnalysis = {
  fur: string;
  zones: PetZones;
  pattern: PetPattern;
  catStyle: CatStyle;
  dogBreed: DogBreed;
  suggestedKind: PetKind;
  /** Circular portrait for the head in 3D. */
  face: string;
  /** Soft body marks painted on the back. */
  drawing: string;
  summary: string;
};

type Rgb = { r: number; g: number; b: number; count: number };

function clampByte(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function toHex({ r, g, b }: Pick<Rgb, "r" | "g" | "b">) {
  return `#${[r, g, b].map((channel) => clampByte(channel).toString(16).padStart(2, "0")).join("")}`;
}

function luma({ r, g, b }: Pick<Rgb, "r" | "g" | "b">) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturation({ r, g, b }: Pick<Rgb, "r" | "g" | "b">) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max <= 1) return 0;
  return (max - min) / max;
}

function dist(a: Pick<Rgb, "r" | "g" | "b">, b: Pick<Rgb, "r" | "g" | "b">) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo leer la imagen."));
    image.src = src;
  });
}

function drawFitted(image: CanvasImageSource, maxEdge = MAX_EDGE) {
  const width = "width" in image ? Number(image.width) : MAX_EDGE;
  const height = "height" in image ? Number(image.height) : MAX_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No se pudo preparar el lienzo.");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

/** Drop near-white / flat green studio backgrounds so fur colors win. */
function isBackground(r: number, g: number, b: number) {
  const light = luma({ r, g, b });
  if (light > 235 && saturation({ r, g, b }) < 0.12) return true;
  if (g > r + 28 && g > b + 18 && light > 120) return true;
  return false;
}

function averageRegion(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Rgb | null {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const left = Math.max(0, Math.floor(x0));
  const top = Math.max(0, Math.floor(y0));
  const right = Math.min(width, Math.ceil(x1));
  const bottom = Math.min(height, Math.ceil(y1));
  for (let y = top; y < bottom; y += SAMPLE_STEP) {
    for (let x = left; x < right; x += SAMPLE_STEP) {
      const i = (y * width + x) * 4;
      const pr = data[i];
      const pg = data[i + 1];
      const pb = data[i + 2];
      const pa = data[i + 3];
      if (pa < 40 || isBackground(pr, pg, pb)) continue;
      r += pr;
      g += pg;
      b += pb;
      count += 1;
    }
  }
  if (!count) return null;
  return { r: r / count, g: g / count, b: b / count, count };
}

function clusterColors(samples: Rgb[], k = 4): Rgb[] {
  if (!samples.length) return [{ r: 200, g: 150, b: 100, count: 1 }];
  const centers = samples
    .slice()
    .sort((a, b) => b.count - a.count)
    .slice(0, k)
    .map((sample) => ({ ...sample }));
  while (centers.length < k) centers.push({ ...samples[centers.length % samples.length] });

  for (let round = 0; round < 8; round++) {
    const buckets: Rgb[] = Array.from({ length: k }, () => ({ r: 0, g: 0, b: 0, count: 0 }));
    for (const sample of samples) {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < centers.length; i++) {
        const d = dist(sample, centers[i]);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      const bucket = buckets[best];
      bucket.r += sample.r * sample.count;
      bucket.g += sample.g * sample.count;
      bucket.b += sample.b * sample.count;
      bucket.count += sample.count;
    }
    for (let i = 0; i < k; i++) {
      const bucket = buckets[i];
      if (!bucket.count) continue;
      centers[i] = {
        r: bucket.r / bucket.count,
        g: bucket.g / bucket.count,
        b: bucket.b / bucket.count,
        count: bucket.count,
      };
    }
  }
  return centers.filter((center) => center.count > 0).sort((a, b) => b.count - a.count);
}

function collectSamples(data: Uint8ClampedArray, width: number, height: number) {
  const samples: Rgb[] = [];
  for (let y = 0; y < height; y += SAMPLE_STEP) {
    for (let x = 0; x < width; x += SAMPLE_STEP) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 40 || isBackground(r, g, b)) continue;
      samples.push({ r, g, b, count: 1 });
    }
  }
  return samples;
}

function subjectBounds(data: Uint8ClampedArray, width: number, height: number) {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < height; y += SAMPLE_STEP) {
    for (let x = 0; x < width; x += SAMPLE_STEP) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 40 || isBackground(data[i], data[i + 1], data[i + 2])) continue;
      found = true;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (!found) return { minX: 0, minY: 0, maxX: width, maxY: height };
  const padX = (maxX - minX) * 0.04;
  const padY = (maxY - minY) * 0.04;
  return {
    minX: Math.max(0, minX - padX),
    minY: Math.max(0, minY - padY),
    maxX: Math.min(width, maxX + padX),
    maxY: Math.min(height, maxY + padY),
  };
}

function pickPattern(clusters: Rgb[]): PetPattern {
  if (clusters.length < 2) return "liso";
  const gap = dist(clusters[0], clusters[1]);
  const third = clusters[2] ? dist(clusters[0], clusters[2]) : 0;
  if (gap > 90 && third > 70) return "tricolor";
  if (gap > 85) return "bicolor";
  if (gap > 55 && saturation(clusters[1]) > 0.25) return "manchas";
  if (gap > 40) return "rayas";
  return "liso";
}

function pickCatStyle(fur: Rgb, clusters: Rgb[]): CatStyle {
  const tone = luma(fur);
  const second = clusters[1];
  if (tone < 55) return "esmoquin";
  if (tone > 190 && second && luma(second) < 90) return "siames";
  if (fur.r > fur.g + 20 && fur.r > fur.b + 25 && tone > 90 && tone < 180) {
    return second && dist(fur, second) > 50 ? "carey" : "atigrado";
  }
  if (tone > 185) return "esponjoso";
  return "clasico";
}

function pickDogBreed(bounds: { minX: number; minY: number; maxX: number; maxY: number }): DogBreed {
  const width = Math.max(1, bounds.maxX - bounds.minX);
  const height = Math.max(1, bounds.maxY - bounds.minY);
  const ratio = width / height;
  if (ratio > 1.35) return "salchicha";
  if (ratio < 0.85) return "golden";
  return "labrador";
}

function pickKind(fur: Rgb, bounds: { minX: number; minY: number; maxX: number; maxY: number }): PetKind {
  const width = Math.max(1, bounds.maxX - bounds.minX);
  const height = Math.max(1, bounds.maxY - bounds.minY);
  const ratio = width / height;
  const tone = luma(fur);
  if (ratio > 1.3) return "dog";
  if (tone > 200 && saturation(fur) < 0.18) return "bunny";
  if (fur.r > fur.b + 30 && fur.r > fur.g + 10) return "cat";
  return ratio < 0.9 ? "dog" : "cat";
}

function makeFacePortrait(
  source: HTMLCanvasElement,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
) {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const side = Math.min(width, height) * 0.72;
  const cx = bounds.minX + width * 0.5;
  const cy = bounds.minY + height * 0.38;
  const canvas = document.createElement("canvas");
  canvas.width = FACE_SIZE;
  canvas.height = FACE_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.clearRect(0, 0, FACE_SIZE, FACE_SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(FACE_SIZE / 2, FACE_SIZE / 2, FACE_SIZE * 0.48, FACE_SIZE * 0.48, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(
    source,
    cx - side / 2,
    cy - side / 2,
    side,
    side,
    0,
    0,
    FACE_SIZE,
    FACE_SIZE,
  );
  ctx.restore();
  // Soft edge so the head decal blends into the fur.
  const fade = ctx.createRadialGradient(
    FACE_SIZE / 2,
    FACE_SIZE / 2,
    FACE_SIZE * 0.28,
    FACE_SIZE / 2,
    FACE_SIZE / 2,
    FACE_SIZE * 0.5,
  );
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE);
  ctx.globalCompositeOperation = "source-over";
  return canvas.toDataURL("image/png");
}

function makeBodyDrawing(
  source: HTMLCanvasElement,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  fur: string,
  accent: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 288;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const bodyY = bounds.minY + height * 0.42;
  const bodyH = height * 0.45;
  ctx.globalAlpha = 0.55;
  ctx.drawImage(
    source,
    bounds.minX,
    bodyY,
    width,
    bodyH,
    24,
    36,
    canvas.width - 48,
    canvas.height - 72,
  );
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = accent;
  for (let i = 0; i < 7; i++) {
    const x = 40 + ((i * 47) % (canvas.width - 80));
    const y = 50 + ((i * 31) % (canvas.height - 100));
    ctx.beginPath();
    ctx.ellipse(x, y, 18 + (i % 3) * 6, 12 + (i % 2) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = fur;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  return canvas.toDataURL("image/png");
}

export async function analyzePetPhoto(file: Blob): Promise<PetPhotoAnalysis> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const { canvas, ctx } = drawFitted(image);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const bounds = subjectBounds(data, width, height);
    const samples = collectSamples(data, width, height);
    if (!samples.length) throw new Error("No encontré a la mascota en la foto. Probá con más luz o menos fondo.");
    const clusters = clusterColors(samples);
    const furRgb = clusters[0];
    const fur = toHex(furRgb);
    const top = averageRegion(
      data,
      width,
      height,
      bounds.minX,
      bounds.minY,
      bounds.maxX,
      bounds.minY + (bounds.maxY - bounds.minY) * 0.28,
    );
    const bottom = averageRegion(
      data,
      width,
      height,
      bounds.minX,
      bounds.minY + (bounds.maxY - bounds.minY) * 0.72,
      bounds.maxX,
      bounds.maxY,
    );
    const mid = averageRegion(
      data,
      width,
      height,
      bounds.minX + (bounds.maxX - bounds.minX) * 0.2,
      bounds.minY + (bounds.maxY - bounds.minY) * 0.35,
      bounds.maxX - (bounds.maxX - bounds.minX) * 0.2,
      bounds.minY + (bounds.maxY - bounds.minY) * 0.7,
    );
    const accent = clusters[1] ?? furRgb;
    const zones: PetZones = {};
    if (mid) zones.back = toHex(mid);
    if (top) zones.ears = toHex(top);
    if (bottom) zones.paws = toHex(bottom);
    const pattern = pickPattern(clusters);
    const catStyle = pickCatStyle(furRgb, clusters);
    const dogBreed = pickDogBreed(bounds);
    const suggestedKind = pickKind(furRgb, bounds);
    const face = makeFacePortrait(canvas, bounds);
    const drawing = makeBodyDrawing(canvas, bounds, fur, toHex(accent));
    const kindLabel = suggestedKind === "cat" ? "gatito" : suggestedKind === "dog" ? "perrito" : "conejito";
    return {
      fur,
      zones,
      pattern,
      catStyle,
      dogBreed,
      suggestedKind,
      face,
      drawing,
      summary: `Detecté un ${kindLabel} con pelaje ${fur}, marcas ${pattern} y una carita lista para el 3D.`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function analysisToLook(analysis: PetPhotoAnalysis, kind: PetKind): Partial<PetLook> {
  // Keep catStyle clasico so the extracted fur color actually tints the 3D model.
  return {
    fur: analysis.fur,
    zones: analysis.zones,
    pattern: kind === "bunny" ? "liso" : analysis.pattern,
    catStyle: "clasico",
    dogBreed: kind === "dog" ? analysis.dogBreed : "labrador",
    face: analysis.face || undefined,
    drawing: analysis.drawing || undefined,
  };
}
