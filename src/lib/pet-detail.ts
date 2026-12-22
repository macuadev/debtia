export const PET_DETAIL_SIZE = 1024;
export const PET_DETAIL_BRUSH = 28;
/** UV gap that means the finger crossed a seam instead of staying on one island. */
export const PET_DETAIL_SEAM = 96;

export type DetailPoint = { x: number; y: number };

export function createDetailCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = PET_DETAIL_SIZE;
  canvas.height = PET_DETAIL_SIZE;
  return canvas;
}

export function uvToDetailPoint(uv: { x: number; y: number }): DetailPoint {
  // CanvasTexture uses flipY=false to match the GLTF atlas, so v maps straight to canvas y.
  return {
    x: uv.x * PET_DETAIL_SIZE,
    y: uv.y * PET_DETAIL_SIZE,
  };
}

export function strokeDetail(
  ctx: CanvasRenderingContext2D,
  from: DetailPoint,
  to: DetailPoint,
  options: { color: string; size: number; erase: boolean },
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = options.size;
  ctx.globalCompositeOperation = options.erase ? "destination-out" : "source-over";
  ctx.strokeStyle = options.erase ? "#000" : options.color;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  // A tap is a zero-length line, so nudge a dot onto the canvas.
  if (from.x === to.x && from.y === to.y) {
    ctx.beginPath();
    ctx.arc(to.x, to.y, options.size / 2, 0, Math.PI * 2);
    ctx.fillStyle = options.erase ? "#000" : options.color;
    ctx.fill();
  }
  ctx.restore();
}

/** Keep a drag continuous on the cat. A UV jump is a seam, so stamp instead of drawing across the atlas. */
export function connectDetailStroke(
  ctx: CanvasRenderingContext2D,
  from: DetailPoint | null,
  to: DetailPoint,
  options: { color: string; size: number; erase: boolean },
) {
  if (!from) {
    strokeDetail(ctx, to, to, options);
    return;
  }
  const gap = Math.hypot(to.x - from.x, to.y - from.y);
  if (gap > Math.max(PET_DETAIL_SEAM, options.size * 2.4)) {
    // Seam: stamp the new island. Screen-space samples keep the visible stroke continuous.
    strokeDetail(ctx, to, to, options);
    return;
  }
  strokeDetail(ctx, from, to, options);
}

export function fillDetail(ctx: CanvasRenderingContext2D, color: string) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

export function loadDetailImage(dataUrl: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export function sampleImageColor(
  image: CanvasImageSource,
  width: number,
  height: number,
  x: number,
  y: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const px = Math.min(canvas.width - 1, Math.max(0, Math.round(x)));
  const py = Math.min(canvas.height - 1, Math.max(0, Math.round(y)));
  const pixel = ctx.getImageData(px, py, 1, 1).data;
  if (pixel[3] < 8) return null;
  return rgbToHex(pixel[0], pixel[1], pixel[2]);
}
