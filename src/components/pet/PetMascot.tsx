"use client";

import { useId } from "react";
import {
  DEFAULT_PET_LOOKS,
  mixHex,
  shadeHex,
  type CatStyle,
  type PetKind,
  type PetLook,
  type PetMood,
} from "@/lib/pet";

type Props = {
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
  preview?: boolean;
};

type Palette = {
  fur: string;
  shade: string;
  deep: string;
  belly: string;
  inner: string;
  point: string;
  cream: string;
  eyes: string;
  nose: string;
  highlight: string;
};

export function PetMascot({
  kind,
  mood,
  look,
  eating = false,
  walking = false,
  sitting = false,
  petting = false,
  grabbing = false,
  happy = false,
  pleading = false,
  facing = "right",
  preview = false,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const dead = mood === "dead";
  const hungry = mood === "hungry" || mood === "waiting";
  const asking = pleading && kind === "cat" && !dead && !eating;
  const moving = walking && !dead && !eating && !sitting && !petting && !grabbing && !asking;
  const appearance = look ?? DEFAULT_PET_LOOKS[kind];
  const palette = paletteFor(kind, appearance, dead);
  const motion = dead
    ? "pet-lie"
    : eating
      ? "pet-eat"
      : asking
        ? "pet-plead"
        : petting
        ? "pet-petted"
        : grabbing
          ? "pet-grab"
          : sitting
            ? "pet-sit"
            : moving
              ? kind === "bunny"
                ? "pet-hop"
                : "pet-walk"
              : happy
          ? "pet-happy"
          : "pet-idle";

  return (
    <span
      className={`inline-flex ${preview ? "h-32 w-44" : "h-[5.6rem] w-[8rem]"} ${facing === "left" && !asking ? "-scale-x-100" : ""}`}
    >
      <svg
        viewBox="0 0 200 140"
        className={`h-full w-full ${dead ? "opacity-80 grayscale" : ""} ${motion} ${moving ? "pet-moving" : ""}`}
        style={{ filter: "drop-shadow(0 3px 2px rgba(0,0,0,0.28))" }}
        role="img"
        aria-label={labelFor(kind, dead)}
      >
        <ellipse cx="98" cy="129" rx="56" ry="7.5" fill="rgba(0,0,0,0.08)" />
        <ellipse cx="98" cy="128" rx="44" ry="4.6" fill="rgba(0,0,0,0.16)" />
        {kind === "dog" ? (
          <DogBody uid={uid} palette={palette} dead={dead} hungry={hungry} eating={eating} />
        ) : null}
        {kind === "bunny" ? (
          <BunnyBody uid={uid} palette={palette} dead={dead} hungry={hungry} eating={eating} />
        ) : null}
        {kind === "cat" && asking ? (
          <PleadingCat uid={uid} palette={palette} style={appearance.catStyle} />
        ) : null}
        {kind === "cat" && !asking ? (
          <CatBody
            uid={uid}
            palette={palette}
            style={appearance.catStyle}
            dead={dead}
            hungry={hungry}
            eating={eating}
          />
        ) : null}
      </svg>
    </span>
  );
}

function paletteFor(kind: PetKind, look: PetLook, dead: boolean): Palette {
  const fur = dead ? "#8d8680" : look.fur;
  return {
    fur,
    shade: shadeHex(fur, -0.22),
    deep: shadeHex(fur, -0.38),
    belly: mixHex(fur, "#fff6ea", kind === "bunny" ? 0.42 : 0.38),
    inner: mixHex(fur, "#f3c2b4", 0.55),
    point: shadeHex(fur, -0.46),
    cream: mixHex(fur, "#fff8ef", 0.62),
    eyes: dead ? "#5c564f" : look.eyes,
    nose: dead ? "#6a615a" : kind === "dog" ? "#2a211c" : "#d9786c",
    highlight: mixHex(fur, "#fffaf3", 0.34),
  };
}

function labelFor(kind: PetKind, dead: boolean) {
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  return dead ? `El ${animal} está muerto` : `El ${animal} que come deudas`;
}

function CoatDefs({
  uid,
  fur,
  shade,
  deep,
  highlight,
  cream,
  inner,
}: {
  uid: string;
  fur: string;
  shade: string;
  deep: string;
  highlight: string;
  cream: string;
  inner: string;
}) {
  return (
    <defs>
      <linearGradient id={`${uid}-body`} x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0" stopColor={highlight} />
        <stop offset="0.42" stopColor={fur} />
        <stop offset="1" stopColor={shade} />
      </linearGradient>
      <radialGradient id={`${uid}-head`} cx="38%" cy="32%" r="72%">
        <stop offset="0" stopColor={highlight} />
        <stop offset="0.62" stopColor={fur} />
        <stop offset="1" stopColor={shade} />
      </radialGradient>
      <linearGradient id={`${uid}-belly`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={cream} stopOpacity="0.15" />
        <stop offset="1" stopColor={cream} stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id={`${uid}-ear`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={inner} />
        <stop offset="1" stopColor={mixHex(inner, "#c46d68", 0.25)} />
      </linearGradient>
      <pattern id={`${uid}-coat`} width="5.5" height="6" patternUnits="userSpaceOnUse">
        <path d="M1.3 5.2 Q2.1 2.8 1.5 0.7" fill="none" stroke={deep} strokeWidth="0.55" opacity="0.22" />
        <path d="M3.8 5.5 Q4.5 3 3.7 0.9" fill="none" stroke={shade} strokeWidth="0.45" opacity="0.28" />
      </pattern>
      <filter id={`${uid}-soft`} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.4" stdDeviation="1.1" floodColor="#1a120e" floodOpacity="0.28" />
      </filter>
      <radialGradient id={`${uid}-gloss`} cx="32%" cy="28%" r="70%">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
        <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.08" />
        <stop offset="1" stopColor="#1a120e" stopOpacity="0.28" />
      </radialGradient>
    </defs>
  );
}

function Eye({
  dead,
  cx,
  cy,
  iris,
  slit = false,
  uid,
}: {
  dead: boolean;
  cx: number;
  cy: number;
  iris: string;
  slit?: boolean;
  uid: string;
}) {
  if (dead) {
    return (
      <path
        d={`M${cx - 4.2} ${cy - 4} l8.4 8 M${cx + 4.2} ${cy - 4} l-8.4 8`}
        stroke="#2a211c"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g className="pet-blink">
      <ellipse cx={cx} cy={cy} rx="6.2" ry="7.1" fill="#1a120e" />
      <ellipse cx={cx} cy={cy + 0.2} rx="5.5" ry="6.4" fill="#fbf7f2" />
      <ellipse cx={cx} cy={cy + 0.35} rx="4.3" ry="5.1" fill={iris} />
      <ellipse cx={cx} cy={cy + 0.35} rx="4.3" ry="5.1" fill={`url(#${uid}-gloss)`} />
      {slit ? (
        <ellipse cx={cx} cy={cy + 0.5} rx="1.35" ry="3.8" fill="#100c0a" />
      ) : (
        <circle cx={cx} cy={cy + 0.5} r="2.35" fill="#100c0a" />
      )}
      <ellipse cx={cx - 1.6} cy={cy - 2.1} rx="1.7" ry="1.25" fill="#fff" opacity="0.96" />
      <circle cx={cx + 1.8} cy={cy + 1.7} r="0.7" fill="#fff" opacity="0.6" />
      <path
        d={`M${cx - 4.4} ${cy - 1.2} Q${cx} ${cy - 5.6} ${cx + 4.4} ${cy - 1.1}`}
        fill="none"
        stroke="#2a211c"
        strokeWidth="0.7"
        opacity="0.45"
      />
    </g>
  );
}

function Leg({
  className,
  gait,
  fur,
  shade,
  x,
  y,
  length,
  width,
  hind = false,
}: {
  className?: string;
  gait: string;
  fur: string;
  shade: string;
  x: number;
  y: number;
  length: number;
  width: number;
  hind?: boolean;
}) {
  const hipX = x + width * 0.45;
  const kneeY = y + length * (hind ? 0.42 : 0.46);
  const pawY = y + length;
  const toe = shadeHex(shade, -0.18);
  const pad = mixHex(shade, "#c9847a", 0.35);
  return (
    <g className={`pet-leg ${gait} ${className ?? ""}`}>
      <g className="pet-leg-hip" style={{ transformOrigin: `${hipX}px ${y}px` }}>
        <path
          d={`M${x + 0.4} ${y}
              C ${x - 1.4} ${y + length * 0.2}, ${x - 1.6} ${kneeY - 1}, ${x + 0.6} ${kneeY + 1.2}
              L ${x + width - 0.2} ${kneeY + 0.4}
              C ${x + width + 1.2} ${kneeY - 3}, ${x + width + 0.6} ${y + length * 0.16}, ${x + width - 0.2} ${y + 0.6}
              Z`}
          fill={fur}
        />
        <path
          d={`M${x + 1.4} ${y + 1.5} C ${x + 0.6} ${y + length * 0.2}, ${x + 0.8} ${kneeY - 2}, ${x + 2} ${kneeY}`}
          fill="none"
          stroke="#fff"
          strokeWidth="0.7"
          opacity="0.18"
        />
        <g className="pet-leg-knee" style={{ transformOrigin: `${hipX}px ${kneeY}px` }}>
          <path
            d={`M${x + 1.2} ${kneeY - 1}
                C ${x - 0.2} ${kneeY + length * 0.16}, ${x + 0.3} ${pawY - 7}, ${x + 1.8} ${pawY - 3.2}
                L ${x + width - 0.6} ${pawY - 3.2}
                C ${x + width + 0.7} ${pawY - 8}, ${x + width + 0.3} ${kneeY + length * 0.14}, ${x + width - 0.8} ${kneeY}
                Z`}
            fill={fur}
          />
          {hind ? (
            <path
              d={`M${x + width * 0.15} ${kneeY + 2} Q ${x - 1.2} ${kneeY + length * 0.22} ${x + 1.2} ${pawY - 6}`}
              fill="none"
              stroke={shade}
              strokeWidth="0.8"
              opacity="0.55"
            />
          ) : null}
          <ellipse className="pet-leg-paw" cx={hipX + 0.5} cy={pawY - 1.1} rx={width * 0.82} ry="3.4" fill={shade} />
          <ellipse cx={hipX + 0.4} cy={pawY - 0.4} rx={width * 0.34} ry="1.15" fill={pad} opacity="0.9" />
          <ellipse cx={x + 1.5} cy={pawY + 0.45} rx="1.15" ry="0.8" fill={toe} />
          <ellipse cx={hipX} cy={pawY + 0.85} rx="1.2" ry="0.82" fill={toe} />
          <ellipse cx={x + width - 1.1} cy={pawY + 0.35} rx="1.1" ry="0.75" fill={toe} />
        </g>
      </g>
    </g>
  );
}

function CatBody({
  uid,
  palette,
  style,
  dead,
  hungry,
  eating,
}: {
  uid: string;
  palette: Palette;
  style: CatStyle;
  dead: boolean;
  hungry: boolean;
  eating: boolean;
}) {
  const bodyFur = style === "siames" ? palette.cream : palette.fur;
  const bodyShade = style === "siames" ? shadeHex(palette.cream, -0.16) : palette.shade;
  const bodyHighlight = style === "siames" ? mixHex(palette.cream, "#ffffff", 0.28) : palette.highlight;
  const points = style === "siames" ? palette.point : bodyShade;
  const earFur = style === "siames" ? palette.point : bodyShade;
  const paw = style === "esmoquin" ? "#f7f4ef" : points;
  const fluffy = style === "esponjoso";
  const muzzle = style === "esmoquin" || style === "siames" ? palette.cream : mixHex(bodyFur, "#fff8ef", 0.28);

  return (
    <>
      <CoatDefs
        uid={uid}
        fur={bodyFur}
        shade={bodyShade}
        deep={palette.deep}
        highlight={bodyHighlight}
        cream={style === "esmoquin" ? "#f7f4ef" : palette.belly}
        inner={palette.inner}
      />
      <defs>
        <clipPath id={`${uid}-cat`}>
          <path d="M50 80 C48 60, 66 47, 92 48 C113 45, 130 54, 138 68 C148 61, 160 66, 164 78 C166 92, 151 105, 128 107 C102 111, 72 109, 56 98 C47 92, 46 85, 50 80 Z" />
          <ellipse cx="147" cy="62" rx={fluffy ? 24.5 : 21.5} ry={fluffy ? 20.5 : 18.5} />
        </clipPath>
      </defs>

      <path
        className="pet-tail"
        d="M54 84 C36 82, 18 70, 16 52 C15 40, 26 32, 36 38 C30 46, 32 58, 44 70 C48 76, 52 80, 58 84 Z"
        fill={style === "siames" ? palette.point : bodyShade}
      />
      <path
        className="pet-tail"
        d="M50 78 C34 74, 22 60, 24 46"
        fill="none"
        stroke={bodyHighlight}
        strokeWidth={fluffy ? 2.2 : 1.5}
        strokeLinecap="round"
        opacity="0.35"
      />
      {style === "siames" ? (
        <ellipse className="pet-tail" cx="28" cy="42" rx="7" ry="6" fill={palette.deep} />
      ) : null}
      {style === "atigrado" ? (
        <g className="pet-tail" fill="none" stroke={palette.deep} strokeWidth="1.4" opacity="0.7">
          <path d="M40 74 q6 -2 8 2" />
          <path d="M32 64 q6 -1 8 3" />
          <path d="M26 52 q5 0 7 3" />
        </g>
      ) : null}

      <Leg hind gait="pet-gait-0" fur={paw} shade={points} x={66} y={92} length={34} width={8.5} />
      <Leg gait="pet-gait-1" fur={paw} shade={points} x={104} y={94} length={32} width={8} />

      <path
        d="M50 80 C48 60, 66 47, 92 48 C113 45, 130 54, 138 68 C148 61, 160 66, 164 78 C166 92, 151 105, 128 107 C102 111, 72 109, 56 98 C47 92, 46 85, 50 80 Z"
        fill={`url(#${uid}-body)`}
      />
      <ellipse cx="98" cy="93" rx="30" ry="12.5" fill={`url(#${uid}-belly)`} />
      {fluffy ? <ellipse cx="112" cy="80" rx="20" ry="13" fill={palette.belly} opacity="0.42" /> : null}

      <g clipPath={`url(#${uid}-cat)`}>
        <rect x="40" y="40" width="140" height="80" fill={`url(#${uid}-coat)`} />
        {style === "atigrado" ? <TabbyMarks color={palette.deep} /> : null}
        {style === "carey" ? <CalicoMarks cream={palette.cream} dark={palette.deep} /> : null}
        {style === "siames" ? <ellipse cx="151" cy="66" rx="17" ry="15" fill={palette.point} opacity="0.92" /> : null}
        <ellipse cx="108" cy="58" rx="22" ry="8" fill="#fff" opacity="0.08" />
      </g>

      <ellipse cx="147" cy="62" rx={fluffy ? 24.5 : 21.5} ry={fluffy ? 20.5 : 18.5} fill={`url(#${uid}-head)`} />
      <g clipPath={`url(#${uid}-cat)`}>
        <ellipse cx="147" cy="62" rx="16" ry="12" fill={`url(#${uid}-coat)`} opacity="0.7" />
      </g>
      {fluffy ? (
        <>
          <ellipse cx="127" cy="71" rx="11" ry="8.5" fill={bodyFur} />
          <ellipse cx="165" cy="71" rx="10" ry="7.5" fill={bodyFur} />
          <path d="M124 64 q-6 8 2 12" fill="none" stroke={bodyShade} strokeWidth="1.1" opacity="0.45" />
        </>
      ) : null}

      <path d="M127 51 L120 22 L143 45 Z" fill={earFur} />
      <path d="M154 45 L170 18 L166 50 Z" fill={earFur} />
      <path d="M129 48 L125 30 L140 45 Z" fill={dead ? "#9a9188" : `url(#${uid}-ear)`} />
      <path d="M156 45 L166 28 L163 47 Z" fill={dead ? "#9a9188" : `url(#${uid}-ear)`} />
      <path d="M128 40 L126 34" stroke={bodyHighlight} strokeWidth="0.7" opacity="0.5" />
      <path d="M160 36 L164 30" stroke={bodyHighlight} strokeWidth="0.7" opacity="0.45" />

      <ellipse cx="159" cy="71" rx="11" ry="7.4" fill={muzzle} />
      <ellipse cx="156" cy="73" rx="4.2" ry="3.2" fill={mixHex(muzzle, "#ffffff", 0.2)} opacity="0.7" />
      <ellipse cx="164" cy="73" rx="4.2" ry="3.2" fill={mixHex(muzzle, "#ffffff", 0.15)} opacity="0.65" />
      <Eye dead={dead} cx={140} cy={60} iris={palette.eyes} slit uid={uid} />
      <Eye dead={dead} cx={154} cy={60} iris={palette.eyes} slit uid={uid} />
      <path d="M159.2 67.2 L164.2 70.4 L159.2 73.6 Z" fill={palette.nose} />
      <ellipse cx="160.4" cy="68.6" rx="1.1" ry="0.55" fill="#fff" opacity="0.45" />
      {eating ? (
        <ellipse className="pet-mouth" cx="162" cy="78" rx="6" ry="4.2" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M153 78 q9 4.5 15 0" : "M152 77 q10 6.5 17 -1"}
          stroke="#3b2418"
          strokeWidth="1.7"
          strokeLinecap="round"
          fill="none"
        />
      )}
      <path
        d="M164 70 C174 68, 182 67, 190 66 M164 73.5 C176 73.5, 184 74, 191 75 M150 71.5 C142 70, 136 69, 128 68 M150 75 C141 75.5, 134 76.5, 126 77.5"
        fill="none"
        stroke={bodyShade}
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.85"
      />

      <Leg hind gait="pet-gait-2" fur={style === "siames" ? points : bodyFur} shade={points} x={78} y={94} length={34} width={9} />
      <Leg gait="pet-gait-3" fur={style === "esmoquin" ? "#f7f4ef" : style === "siames" ? points : bodyFur} shade={points} x={118} y={96} length={32} width={8.5} />
    </>
  );
}

function TabbyMarks({ color }: { color: string }) {
  return (
    <g fill="none" stroke={color} strokeLinecap="round" opacity="0.7">
      <path d="M68 60 q9 9 4 20" strokeWidth="2.3" />
      <path d="M82 56 q9 11 3 24" strokeWidth="2.2" />
      <path d="M96 56 q8 11 2 24" strokeWidth="2.2" />
      <path d="M110 60 q7 9 2 20" strokeWidth="2" />
      <path d="M134 50 q5 9 1 15" strokeWidth="1.7" />
      <path d="M145 48 q4 9 0 15" strokeWidth="1.7" />
      <path d="M156 50 q4 8 0 13" strokeWidth="1.6" />
      <path d="M74 66 q6 2 10 -1" strokeWidth="1.2" opacity="0.7" />
      <path d="M90 64 q6 2 9 -1" strokeWidth="1.2" opacity="0.7" />
    </g>
  );
}

function CalicoMarks({ cream, dark }: { cream: string; dark: string }) {
  return (
    <g>
      <ellipse cx="78" cy="70" rx="15" ry="12.5" fill={cream} opacity="0.95" />
      <ellipse cx="108" cy="64" rx="13" ry="10.5" fill={dark} opacity="0.9" />
      <ellipse cx="128" cy="85" rx="11" ry="8.5" fill={cream} opacity="0.92" />
      <ellipse cx="150" cy="55" rx="8.5" ry="7.2" fill={dark} opacity="0.88" />
      <ellipse cx="92" cy="86" rx="8" ry="6" fill={dark} opacity="0.55" />
    </g>
  );
}

function DogBody({
  uid,
  palette,
  dead,
  hungry,
  eating,
}: {
  uid: string;
  palette: Palette;
  dead: boolean;
  hungry: boolean;
  eating: boolean;
}) {
  return (
    <>
      <CoatDefs
        uid={uid}
        fur={palette.fur}
        shade={palette.shade}
        deep={palette.deep}
        highlight={palette.highlight}
        cream={palette.belly}
        inner={palette.inner}
      />
      <defs>
        <clipPath id={`${uid}-dog`}>
          <path d="M46 81 C44 58, 64 46, 92 47 C115 45, 134 55, 142 70 C156 65, 170 73, 172 86 C170 101, 151 109, 124 109 C94 113, 66 109, 52 96 C44 90, 42 86, 46 81 Z" />
        </clipPath>
      </defs>
      <path
        className="pet-tail-wag"
        d="M50 78 C34 74, 20 60, 24 46 C27 38, 40 36, 44 46 C38 52, 40 64, 50 72 Z"
        fill={palette.shade}
      />
      <path
        className="pet-tail-wag"
        d="M46 72 C34 66, 28 54, 32 46"
        fill="none"
        stroke={palette.highlight}
        strokeWidth="1.6"
        opacity="0.35"
      />
      <Leg hind gait="pet-gait-0" fur={palette.shade} shade={palette.deep} x={64} y={94} length={34} width={9.5} />
      <Leg gait="pet-gait-1" fur={palette.shade} shade={palette.deep} x={108} y={96} length={32} width={9} />

      <path
        d="M46 81 C44 58, 64 46, 92 47 C115 45, 134 55, 142 70 C156 65, 170 73, 172 86 C170 101, 151 109, 124 109 C94 113, 66 109, 52 96 C44 90, 42 86, 46 81 Z"
        fill={`url(#${uid}-body)`}
      />
      <ellipse cx="100" cy="95" rx="32" ry="12.5" fill={`url(#${uid}-belly)`} />
      <g clipPath={`url(#${uid}-dog)`}>
        <rect x="40" y="40" width="140" height="80" fill={`url(#${uid}-coat)`} />
        <ellipse cx="86" cy="70" rx="17" ry="12" fill={palette.shade} opacity="0.22" />
        <ellipse cx="108" cy="56" rx="20" ry="7" fill="#fff" opacity="0.08" />
      </g>

      <ellipse cx="148" cy="64" rx="23" ry="19.5" fill={`url(#${uid}-head)`} />
      <path
        d="M126 58 C120 62, 118 78, 124 88 C128 92, 134 86, 134 76 C134 66, 132 58, 126 58 Z"
        fill={palette.shade}
      />
      <path d="M128 64 C126 72, 127 82, 130 86" fill="none" stroke={palette.deep} strokeWidth="0.8" opacity="0.45" />
      <ellipse cx="167" cy="75" rx="17" ry="10.5" fill={palette.belly} />
      <ellipse cx="170" cy="73" rx="8" ry="5" fill={mixHex(palette.belly, "#ffffff", 0.25)} opacity="0.7" />
      <Eye dead={dead} cx={142} cy={60} iris={palette.eyes} uid={uid} />
      <Eye dead={dead} cx={156} cy={60} iris={palette.eyes} uid={uid} />
      <ellipse cx="177" cy="72" rx="5" ry="3.6" fill={palette.nose} />
      <ellipse cx="175.6" cy="70.8" rx="1.3" ry="0.7" fill="#fff" opacity="0.35" />
      <path d="M176 73.4 v2.2" stroke="#1a120e" strokeWidth="0.7" opacity="0.5" />
      {eating ? (
        <ellipse className="pet-mouth" cx="174" cy="82" rx="6.2" ry="4" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M165 82 q9 4.5 15 0" : "M164 81 q10 5.5 17 -1"}
          stroke="#3b2418"
          strokeWidth="1.7"
          strokeLinecap="round"
          fill="none"
        />
      )}
      <path d="M170 78 q7 9 1.5 13" stroke="#c45b62" strokeWidth="2.3" fill="none" strokeLinecap="round" />
      <ellipse cx="172" cy="88" rx="2.2" ry="1.4" fill="#e08a90" opacity="0.8" />

      <Leg hind gait="pet-gait-2" fur={palette.fur} shade={palette.deep} x={78} y={96} length={34} width={10} />
      <Leg gait="pet-gait-3" fur={palette.fur} shade={palette.deep} x={122} y={98} length={32} width={9.5} />
    </>
  );
}

function BunnyBody({
  uid,
  palette,
  dead,
  hungry,
  eating,
}: {
  uid: string;
  palette: Palette;
  dead: boolean;
  hungry: boolean;
  eating: boolean;
}) {
  return (
    <>
      <CoatDefs
        uid={uid}
        fur={palette.fur}
        shade={palette.shade}
        deep={palette.deep}
        highlight={palette.highlight}
        cream={palette.belly}
        inner={palette.inner}
      />
      <defs>
        <clipPath id={`${uid}-bunny`}>
          <ellipse cx="90" cy="86" rx="40" ry="25" />
          <circle cx="136" cy="70" r="21" />
        </clipPath>
      </defs>
      <ellipse cx="50" cy="92" rx="10" ry="9.2" fill={palette.belly} />
      <ellipse cx="48" cy="90" rx="4" ry="3.2" fill="#fff" opacity="0.35" />
      <Leg className="pet-leg-hind" hind gait="pet-gait-hind" fur={palette.shade} shade={palette.deep} x={62} y={96} length={30} width={13} />
      <ellipse cx="92" cy="86" rx="39.5" ry="24.5" fill={`url(#${uid}-body)`} />
      <ellipse cx="78" cy="90" rx="16" ry="14" fill={palette.shade} opacity="0.18" />
      <ellipse cx="97" cy="95" rx="23" ry="12.5" fill={`url(#${uid}-belly)`} />
      <g clipPath={`url(#${uid}-bunny)`}>
        <rect x="48" y="48" width="120" height="70" fill={`url(#${uid}-coat)`} />
        <ellipse cx="104" cy="72" rx="16" ry="6" fill="#fff" opacity="0.1" />
      </g>
      <circle cx="136" cy="70" r="20.5" fill={`url(#${uid}-head)`} />
      <ellipse cx="148" cy="76" rx="8" ry="6" fill={palette.belly} opacity="0.85" />
      <ellipse className="pet-ear" cx="125" cy="34" rx="7.2" ry="26" fill={`url(#${uid}-body)`} />
      <ellipse className="pet-ear" cx="145" cy="30" rx="7.2" ry="27" fill={`url(#${uid}-body)`} />
      <ellipse cx="125" cy="36" rx="3.1" ry="17" fill={dead ? "#9a9188" : `url(#${uid}-ear)`} />
      <ellipse cx="145" cy="32" rx="3.1" ry="18" fill={dead ? "#9a9188" : `url(#${uid}-ear)`} />
      <path d="M122 20 q3 8 1 16" fill="none" stroke={palette.highlight} strokeWidth="0.8" opacity="0.45" />
      <Eye dead={dead} cx={130} cy={68} iris={palette.eyes} uid={uid} />
      <Eye dead={dead} cx={144} cy={68} iris={palette.eyes} uid={uid} />
      <ellipse cx="154" cy="76.5" rx="4.1" ry="2.9" fill={dead ? "#8d847c" : "#e39aaa"} />
      <path d="M154 75.2 v2.4" stroke="#c46d78" strokeWidth="0.6" opacity="0.7" />
      {eating ? (
        <ellipse className="pet-mouth" cx="152" cy="84" rx="5" ry="3.4" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M145 84 q7 4.2 12 0" : "M144 83 q8 5.2 14 -1"}
          stroke="#5c463c"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      )}
      <path
        d="M154 76 C162 74, 170 73, 176 72 M154 79 C164 79.5, 172 81, 178 82 M140 78 C132 78, 126 79, 120 80"
        fill="none"
        stroke={palette.shade}
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <Leg className="pet-leg-hind" hind gait="pet-gait-hind-near" fur={palette.fur} shade={palette.deep} x={74} y={98} length={30} width={12} />
      <Leg className="pet-leg-front" gait="pet-gait-front" fur={palette.shade} shade={palette.deep} x={104} y={94} length={30} width={8} />
      <Leg className="pet-leg-front" gait="pet-gait-front-near" fur={palette.fur} shade={palette.deep} x={116} y={92} length={32} width={8} />
    </>
  );
}

function PleadingCat({
  uid,
  palette,
  style,
}: {
  uid: string;
  palette: Palette;
  style: CatStyle;
}) {
  const fur = style === "siames" ? palette.cream : palette.fur;
  const shade = style === "siames" ? shadeHex(palette.cream, -0.18) : palette.shade;
  const highlight = mixHex(fur, "#fff8ef", 0.38);
  const face = style === "siames" ? palette.point : fur;
  const muzzle = style === "esmoquin" || style === "siames" ? palette.cream : mixHex(fur, "#fff6ea", 0.45);

  return (
    <>
      <CoatDefs
        uid={uid}
        fur={fur}
        shade={shade}
        deep={palette.deep}
        highlight={highlight}
        cream={palette.belly}
        inner={palette.inner}
      />
      <ellipse cx="100" cy="108" rx="46" ry="24" fill={`url(#${uid}-body)`} />
      <ellipse cx="100" cy="116" rx="28" ry="12" fill={palette.belly} opacity="0.85" />
      <ellipse cx="78" cy="104" rx="12" ry="16" fill={shade} opacity="0.35" />
      <ellipse cx="122" cy="104" rx="12" ry="16" fill={shade} opacity="0.28" />
      <path d="M58 96 C42 88, 36 70, 48 62" fill="none" stroke={shade} strokeWidth="8" strokeLinecap="round" />

      <ellipse cx="100" cy="62" rx="40" ry="36" fill={`url(#${uid}-head)`} filter={`url(#${uid}-soft)`} />
      <ellipse cx="88" cy="48" rx="16" ry="10" fill="#fff" opacity="0.16" />
      <ellipse cx="100" cy="86" rx="22" ry="10" fill="#1a120e" opacity="0.12" />
      <ellipse cx="100" cy="74" rx="26" ry="18" fill={face} opacity={style === "siames" ? 0.95 : 0.2} />
      <path d="M66 40 L58 12 L86 34 Z" fill={style === "siames" ? palette.point : shade} />
      <path d="M134 40 L142 12 L114 34 Z" fill={style === "siames" ? palette.point : shade} />
      <path d="M68 38 L64 20 L82 34 Z" fill={`url(#${uid}-ear)`} />
      <path d="M132 38 L136 20 L118 34 Z" fill={`url(#${uid}-ear)`} />
      {style === "atigrado" ? (
        <g fill="none" stroke={palette.deep} strokeWidth="2" strokeLinecap="round" opacity="0.7">
          <path d="M84 36 q4 10 0 16" />
          <path d="M100 32 q3 10 0 16" />
          <path d="M116 36 q-3 10 0 16" />
        </g>
      ) : null}

      <ellipse cx="82" cy="60" rx="15" ry="17" fill="#140e0c" />
      <ellipse cx="118" cy="60" rx="15" ry="17" fill="#140e0c" />
      <ellipse cx="82" cy="61" rx="13.2" ry="15.2" fill="#f7f1ea" />
      <ellipse cx="118" cy="61" rx="13.2" ry="15.2" fill="#f7f1ea" />
      <ellipse cx="82" cy="62" rx="9.2" ry="11" fill={palette.eyes} />
      <ellipse cx="118" cy="62" rx="9.2" ry="11" fill={palette.eyes} />
      <ellipse cx="82" cy="63" rx="4.2" ry="7.2" fill="#120e0c" />
      <ellipse cx="118" cy="63" rx="4.2" ry="7.2" fill="#120e0c" />
      <ellipse cx="77.5" cy="55" rx="3.4" ry="2.6" fill="#fff" />
      <ellipse cx="113.5" cy="55" rx="3.4" ry="2.6" fill="#fff" />
      <circle cx="86" cy="68" r="1.5" fill="#fff" opacity="0.7" />
      <circle cx="122" cy="68" r="1.5" fill="#fff" opacity="0.7" />
      <path d="M68 48 Q82 40 96 48" fill="none" stroke={shade} strokeWidth="1.4" opacity="0.55" />
      <path d="M104 48 Q118 40 132 48" fill="none" stroke={shade} strokeWidth="1.4" opacity="0.55" />

      <ellipse cx="100" cy="80" rx="16" ry="11" fill={muzzle} />
      <path d="M96 76 L100 80 L104 76 Z" fill={palette.nose} />
      <path d="M100 80 Q96 86 91 84 M100 80 Q104 86 109 84" fill="none" stroke="#3b2418" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M84 80 H62 M84 84 H60 M116 80 H140 M116 84 H142" stroke={shade} strokeWidth="1" strokeLinecap="round" />

      <ellipse cx="78" cy="108" rx="11" ry="8" fill={style === "esmoquin" ? "#f7f4ef" : fur} />
      <ellipse cx="122" cy="108" rx="11" ry="8" fill={style === "esmoquin" ? "#f7f4ef" : fur} />
      <ellipse cx="100" cy="112" rx="22" ry="8" fill="#c9844a" />
      <ellipse cx="100" cy="109" rx="16" ry="5" fill="#f0d2a8" />
      <ellipse cx="95" cy="108" rx="2.4" ry="1.5" fill="#8a5a32" />
      <ellipse cx="104" cy="109" rx="2.6" ry="1.5" fill="#6f4528" />
    </>
  );
}
