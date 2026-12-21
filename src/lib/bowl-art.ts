import type { BowlLook } from "@/lib/pet";

export const BOWL_ART_WIDTH = 512;
export const BOWL_ART_HEIGHT = 192;
export const BOWL_BRUSH_SIZE = 10;
export const BOWL_HEART_SIZE = 34;

export function bowlFontFamily() {
  if (typeof document === "undefined") return "Georgia, serif";
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-fraunces").trim();
  return family ? `${family}, Georgia, serif` : "Georgia, serif";
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  const scale = size / 32;
  ctx.save();
  ctx.translate(x, y - size * 0.42);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.bezierCurveTo(0, 4, -6, 0, -12, 0);
  ctx.bezierCurveTo(-20, 0, -22, 10, -22, 14);
  ctx.bezierCurveTo(-22, 24, -10, 30, 0, 36);
  ctx.bezierCurveTo(10, 30, 22, 24, 22, 14);
  ctx.bezierCurveTo(22, 10, 20, 0, 12, 0);
  ctx.bezierCurveTo(6, 0, 0, 4, 0, 10);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function contrastStroke(color: string) {
  const hex = color.replace("#", "");
  if (hex.length !== 6) return "rgba(255,255,255,0.7)";
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  const luma = (r * 299 + g * 587 + b * 114) / 1000;
  return luma > 150 ? "rgba(40, 24, 16, 0.45)" : "rgba(255, 250, 244, 0.72)";
}

export function paintBowlName(ctx: CanvasRenderingContext2D, look: Pick<BowlLook, "name" | "letterColor">) {
  const name = look.name.trim();
  if (!name) return;
  const family = bowlFontFamily();
  let size = 52;
  ctx.font = `700 ${size}px ${family}`;
  while (size > 24 && ctx.measureText(name).width > 250) {
    size -= 2;
    ctx.font = `700 ${size}px ${family}`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = contrastStroke(look.letterColor);
  ctx.strokeText(name, BOWL_ART_WIDTH / 2, BOWL_ART_HEIGHT / 2 + 2);
  ctx.fillStyle = look.letterColor;
  ctx.fillText(name, BOWL_ART_WIDTH / 2, BOWL_ART_HEIGHT / 2 + 2);
}

export function paintBowlArt(
  canvas: HTMLCanvasElement,
  look: BowlLook,
  drawing?: CanvasImageSource | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (drawing) ctx.drawImage(drawing, 0, 0, canvas.width, canvas.height);
  paintBowlName(ctx, look);
}

export function paintBowlEditor(
  canvas: HTMLCanvasElement,
  look: BowlLook,
  drawing: CanvasImageSource | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = look.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (drawing) ctx.drawImage(drawing, 0, 0, canvas.width, canvas.height);
  paintBowlName(ctx, look);
}

export function loadBowlDrawing(dataUrl: string) {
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
