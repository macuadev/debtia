"use client";

import type { CSSProperties } from "react";
import dynamic from "next/dynamic";
import { CAT_STYLE_PORTRAITS, DEFAULT_PET_LOOKS, type BowlLook, type CatStyle, type PetKind, type PetLook, type PetMood } from "@/lib/pet";

const PetScene = dynamic(() => import("./PetScene").then((mod) => mod.PetScene), { ssr: false });

type Props = {
  kind: PetKind;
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
  grooming?: "lick" | "scratch" | null;
  facing?: "left" | "right" | "user";
  preview?: boolean;
  fullness?: number;
  bowlLook?: BowlLook;
};

type Pose = { src: string; ratio: number; eyes: Eyes };

const WALK_RATIO: Record<PetKind, number> = { cat: 420 / 344, dog: 420 / 323, bunny: 420 / 356 };
const PLEAD_RATIO: Record<PetKind, number> = { cat: 246 / 420, dog: 292 / 420, bunny: 301 / 420 };
const CAT_PLEAD_RATIO: Partial<Record<CatStyle, number>> = {
  esmoquin: 242 / 420,
  siames: 225 / 420,
  carey: 240 / 420,
  esponjoso: 302 / 420,
};

// Pupil centers and widths in the pleading portraits, as percentages of the cropped image.
type Eyes = { left: [number, number]; right: [number, number]; size: number };
const PLEAD_EYES: Record<string, Eyes> = {
  cat: { left: [34.2, 28.5], right: [66.9, 28.6], size: 12 },
  dog: { left: [38, 24.1], right: [64.1, 23.6], size: 11 },
  bunny: { left: [36.9, 44.7], right: [64.8, 44.6], size: 11.5 },
  "cat-atigrado": { left: [33.6, 28.3], right: [67.4, 28.1], size: 14 },
  "cat-esmoquin": { left: [33.5, 29.3], right: [66.5, 29.3], size: 10.5 },
  "cat-siames": { left: [34.1, 28.3], right: [67.6, 29.3], size: 11.5 },
  "cat-carey": { left: [33.2, 29.7], right: [66.7, 29.7], size: 10.5 },
  "cat-esponjoso": { left: [35.6, 28], right: [61.6, 28.8], size: 9.5 },
};

function poseFor(kind: PetKind, look: PetLook, pleading: boolean): Pose {
  const style = kind === "cat" && CAT_STYLE_PORTRAITS.has(look.catStyle) ? `-${look.catStyle}` : "";
  const suffix = pleading ? "-plead" : "";
  const ratio = pleading
    ? (kind === "cat" ? CAT_PLEAD_RATIO[look.catStyle] : undefined) ?? PLEAD_RATIO[kind]
    : WALK_RATIO[kind];
  return { src: `/pets/pet-${kind}${style}${suffix}.webp`, ratio, eyes: PLEAD_EYES[`${kind}${style}`] };
}

function hexToHsl(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l };
}

const BASE_LIGHTNESS: Record<PetKind, number> = { cat: 0.56, dog: 0.52, bunny: 0.86 };

// The photos carry their own colors, so custom fur is approximated with a CSS filter.
function furFilter(kind: PetKind, look: PetLook): string | undefined {
  if (kind === "cat" && CAT_STYLE_PORTRAITS.has(look.catStyle)) return undefined;
  if (look.fur.toLowerCase() === DEFAULT_PET_LOOKS[kind].fur.toLowerCase()) return undefined;
  const { h, s, l } = hexToHsl(look.fur);
  const brightness = Math.min(1.9, Math.max(0.3, l / BASE_LIGHTNESS[kind]));
  if (s < 0.14) {
    return `grayscale(1) brightness(${brightness.toFixed(2)}) contrast(${l < 0.3 ? 1.25 : 1.05})`;
  }
  const saturate = Math.min(3, Math.max(0.6, s * 2.6));
  return `sepia(1) hue-rotate(${Math.round(h - 32)}deg) saturate(${saturate.toFixed(2)}) brightness(${brightness.toFixed(2)})`;
}

export function PetMascot({
  kind,
  mood,
  look,
  eating = false,
  feeding = false,
  walking = false,
  sitting = false,
  lying = false,
  petting = false,
  grabbing = false,
  happy = false,
  pleading = false,
  cute = false,
  grooming = null,
  facing = "right",
  preview = false,
  fullness = 0,
  bowlLook,
}: Props) {
  const dead = mood === "dead";
  const resolvedLook = look ?? DEFAULT_PET_LOOKS[kind];
  const begging = pleading && !dead;
  const pose = poseFor(kind, resolvedLook, begging);
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  const label = dead
    ? `El ${animal} está muerto`
    : begging
      ? `El ${animal} te mira con ojitos suplicantes y su platito`
      : `El ${animal} que come deudas`;

  const motion = dead
    ? ""
    : begging
      ? "pet-plead"
      : grabbing
        ? "pet-grab"
        : petting
          ? "pet-petted"
          : eating
            ? "pet-eat"
            : walking
              ? kind === "bunny"
                ? "pet-hop"
                : "pet-walk"
              : cute || happy
                ? "pet-happy"
                : grooming
                  ? "pet-groom"
                  : lying
                    ? "pet-lie"
                    : sitting
                      ? "pet-sit"
                      : "pet-idle";

  const filters = [furFilter(kind, resolvedLook), dead ? "grayscale(1) brightness(0.75)" : undefined]
    .filter(Boolean)
    .join(" ");
  const imgStyle: CSSProperties = {
    filter: `${filters} drop-shadow(0 3px 3px rgba(0,0,0,0.35))`.trim(),
  };
  const flip = !begging && facing === "left";

  if (kind === "cat" || kind === "dog" || kind === "bunny") {
    return (
      <span
        role="img"
        aria-label={label}
        className={`relative inline-flex items-end justify-center ${preview ? "h-72 w-80" : "h-full w-full"}`}
      >
        <PetScene
          kind={kind}
          mood={mood}
          look={resolvedLook}
          eating={eating}
          feeding={feeding}
          walking={walking}
          sitting={sitting}
          lying={lying}
          petting={petting}
          grabbing={grabbing}
          happy={happy}
          pleading={begging}
          cute={cute}
          grooming={grooming}
          facing={facing}
          preview={preview}
          fullness={fullness}
          bowlLook={bowlLook}
          label={label}
        />
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label={label}
      className={`relative inline-flex items-end justify-center ${preview ? "h-32 w-44" : "h-[6.2rem] w-[8.6rem]"}`}
    >
      <span
        className={`relative flex h-full items-end justify-center ${begging ? "py-0.5" : ""}`}
        style={{ transform: `${flip ? "scaleX(-1)" : ""} ${dead ? "rotate(180deg)" : ""}`.trim() || undefined }}
      >
        <span
          className={`relative block ${motion}`}
          style={{
            aspectRatio: pose.ratio,
            height: begging ? (preview ? "100%" : "135%") : preview ? "78%" : "82%",
            transformOrigin: "50% 100%",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pose.src}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-contain"
            style={imgStyle}
          />
          {begging
            ? [pose.eyes.left, pose.eyes.right].flatMap(([x, y], index) => {
                const size = pose.eyes.size;
                const delay = `${index * 0.08}s`;
                return [
                  <span
                    key={`pupil-${index}`}
                    aria-hidden
                    className="pet-plead-pupil"
                    style={{ left: `${x}%`, top: `${y}%`, width: `${size * 1.15}%`, animationDelay: delay }}
                  />,
                  <span
                    key={`glint-${index}`}
                    aria-hidden
                    className="pet-plead-glint"
                    style={{ left: `${x - size * 0.2}%`, top: `${y - size * 0.07}%`, width: `${size * 0.36}%`, animationDelay: delay }}
                  />,
                  <span
                    key={`glint-small-${index}`}
                    aria-hidden
                    className="pet-plead-glint"
                    style={{ left: `${x + size * 0.22}%`, top: `${y + size * 0.08}%`, width: `${size * 0.18}%`, animationDelay: delay }}
                  />,
                ];
              })
            : null}
        </span>
      </span>
    </span>
  );
}
