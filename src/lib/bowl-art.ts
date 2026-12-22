import type { BowlLook, BowlPresetPattern } from "@/lib/pet";

// The canvas wraps once around the bowl wall. This ratio keeps its pixels roughly
// square on the 3D surface, so stamps and letters are not stretched.
export const BOWL_ART_WIDTH = 1536;
export const BOWL_ART_HEIGHT = 192;
export const BOWL_BRUSH_SIZE = 10;
export const BOWL_STAMP_SIZE = 56;
export const BOWL_HEART_SIZE = 42;
export const BOWL_EMOJIS = ["❤️", "⭐", "😺", "🐶", "🐰", "✨", "🐾", "🦴"] as const;

const EMOJI_FONTS = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';
const EMOJI_PATTERN = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20E3]/u;
const NAME_MAX_WIDTH = 600;

export function bowlFontFamily() {
  const fallback = `Georgia, ${EMOJI_FONTS}, serif`;
  if (typeof document === "undefined") return fallback;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-fraunces").trim();
  return family ? `${family}, ${fallback}` : fallback;
}

// The left and right edges of the canvas meet at the back of the bowl, so anything
// drawn across one edge is repeated on the other.
function wrapAroundBowl(ctx: CanvasRenderingContext2D, draw: () => void) {
  for (const offset of [-BOWL_ART_WIDTH, 0, BOWL_ART_WIDTH]) {
    ctx.save();
    ctx.translate(offset, 0);
    draw();
    ctx.restore();
  }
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

/** Flat heart stamp for non-wrapping canvases (e.g. pet back painting). */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const scale = size / 36;
  ctx.save();
  ctx.translate(x, y - size / 2);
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

export function stampHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  wrapAroundBowl(ctx, () => {
    drawHeart(ctx, x, y, size, color);
  });
}

export function stampLetter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  letter: string,
  color: string,
) {
  wrapAroundBowl(ctx, () => {
    ctx.font = `700 ${size}px ${bowlFontFamily()}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    if (!EMOJI_PATTERN.test(letter)) {
      ctx.lineWidth = size * 0.14;
      ctx.strokeStyle = contrastStroke(color);
      ctx.strokeText(letter, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(letter, x, y);
  });
}

export function stampEmoji(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, emoji: string) {
  wrapAroundBowl(ctx, () => {
    ctx.font = `${size}px ${EMOJI_FONTS}, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#000";
    ctx.fillText(emoji, x, y);
  });
}

export function strokeBowlLine(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  { color, width, erase }: { color: string; width: number; erase: boolean },
) {
  // Take the short way around the bowl when the pointer crosses the back seam.
  let endX = to.x;
  if (endX - from.x > BOWL_ART_WIDTH / 2) endX -= BOWL_ART_WIDTH;
  else if (from.x - endX > BOWL_ART_WIDTH / 2) endX += BOWL_ART_WIDTH;
  wrapAroundBowl(ctx, () => {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    // A zero-length line paints nothing, so a tap is nudged into a dot.
    ctx.lineTo(endX === from.x && to.y === from.y ? endX + 0.01 : endX, to.y);
    ctx.stroke();
  });
}

function splitEmojiRuns(text: string) {
  const runs: { text: string; emoji: boolean }[] = [];
  for (const { segment } of new Intl.Segmenter().segment(text)) {
    const emoji = EMOJI_PATTERN.test(segment);
    const last = runs.at(-1);
    if (last && !emoji && !last.emoji) last.text += segment;
    else runs.push({ text: segment, emoji });
  }
  return runs;
}

export function paintBowlName(ctx: CanvasRenderingContext2D, look: Pick<BowlLook, "name" | "letterColor">) {
  const name = look.name.trim();
  if (!name) return;
  const family = bowlFontFamily();
  const runs = splitEmojiRuns(name);
  const measure = () => runs.map((run) => ctx.measureText(run.text).width);
  const total = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  let size = 76;
  ctx.font = `700 ${size}px ${family}`;
  let widths = measure();
  while (size > 36 && total(widths) > NAME_MAX_WIDTH) {
    size -= 2;
    ctx.font = `700 ${size}px ${family}`;
    widths = measure();
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.15;
  ctx.strokeStyle = contrastStroke(look.letterColor);
  ctx.fillStyle = look.letterColor;
  const y = BOWL_ART_HEIGHT * 0.45;
  const start = (BOWL_ART_WIDTH - total(widths)) / 2;
  // All outlines go first so they never cover a neighbouring glyph.
  for (const pass of ["stroke", "fill"] as const) {
    let x = start;
    runs.forEach((run, index) => {
      if (pass === "fill") ctx.fillText(run.text, x, y);
      else if (!run.emoji) ctx.strokeText(run.text, x, y);
      x += widths[index];
    });
  }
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

/** Paint a ready-made decoration onto an ink canvas (no name). */
export function paintBowlPresetPattern(ctx: CanvasRenderingContext2D, pattern: BowlPresetPattern) {
  ctx.clearRect(0, 0, BOWL_ART_WIDTH, BOWL_ART_HEIGHT);
  if (pattern === "none") return;
  const midY = BOWL_ART_HEIGHT * 0.55;
  if (pattern === "hearts") {
    for (let i = 0; i < 8; i += 1) {
      const x = (BOWL_ART_WIDTH / 8) * (i + 0.5);
      stampHeart(ctx, x, midY + (i % 2 === 0 ? -18 : 12), BOWL_STAMP_SIZE * 0.85, i % 2 ? "#c4455a" : "#8d4450");
    }
    return;
  }
  if (pattern === "paws") {
    for (let i = 0; i < 6; i += 1) {
      stampEmoji(ctx, (BOWL_ART_WIDTH / 6) * (i + 0.5), midY, BOWL_STAMP_SIZE, "🐾");
    }
    return;
  }
  if (pattern === "stars") {
    for (let i = 0; i < 10; i += 1) {
      stampEmoji(ctx, (BOWL_ART_WIDTH / 10) * (i + 0.5), midY + ((i % 3) - 1) * 16, BOWL_STAMP_SIZE * 0.8, "⭐");
    }
    return;
  }
  // party
  const party = ["✨", "❤️", "⭐", "🐾", "✨", "❤️"] as const;
  party.forEach((emoji, i) => {
    stampEmoji(ctx, (BOWL_ART_WIDTH / party.length) * (i + 0.5), midY, BOWL_STAMP_SIZE, emoji);
  });
}

export function makeBowlPresetDrawing(pattern: BowlPresetPattern) {
  if (pattern === "none") return "";
  const canvas = document.createElement("canvas");
  canvas.width = BOWL_ART_WIDTH;
  canvas.height = BOWL_ART_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  paintBowlPresetPattern(ctx, pattern);
  return canvas.toDataURL("image/png");
}
