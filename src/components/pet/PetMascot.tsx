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
};

export function PetMascot({
  kind,
  mood,
  look,
  eating = false,
  walking = false,
  facing = "right",
  preview = false,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const dead = mood === "dead";
  const hungry = mood === "hungry" || mood === "waiting";
  const moving = walking && !dead && !eating;
  const appearance = look ?? DEFAULT_PET_LOOKS[kind];
  const palette = paletteFor(kind, appearance, dead);
  const motion = dead
    ? "pet-lie"
    : eating
      ? "pet-eat"
      : moving
        ? kind === "bunny"
          ? "pet-hop"
          : "pet-walk"
        : "pet-idle";

  return (
    <span
      className={`inline-flex ${preview ? "h-28 w-40" : "h-[5.1rem] w-[7.4rem]"} ${facing === "left" ? "-scale-x-100" : ""}`}
    >
      <svg
        viewBox="0 0 200 140"
        className={`h-full w-full ${dead ? "opacity-80 grayscale" : ""} ${motion} ${moving ? "pet-moving" : ""}`}
        role="img"
        aria-label={labelFor(kind, dead)}
      >
        <ellipse cx="98" cy="128" rx="52" ry="5" fill="rgba(0,0,0,0.22)" />
        {kind === "dog" ? (
          <DogBody uid={uid} palette={palette} dead={dead} hungry={hungry} eating={eating} />
        ) : null}
        {kind === "bunny" ? (
          <BunnyBody palette={palette} dead={dead} hungry={hungry} eating={eating} />
        ) : null}
        {kind === "cat" ? (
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
  };
}

function labelFor(kind: PetKind, dead: boolean) {
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  return dead ? `El ${animal} está muerto` : `El ${animal} que come deudas`;
}

function Eye({
  dead,
  cx,
  cy,
  iris,
  slit = false,
}: {
  dead: boolean;
  cx: number;
  cy: number;
  iris: string;
  slit?: boolean;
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
      <ellipse cx={cx} cy={cy} rx="4.1" ry="4.8" fill="#f7f3ee" />
      <ellipse cx={cx} cy={cy + 0.2} rx="2.7" ry="3.3" fill={iris} />
      {slit ? (
        <ellipse cx={cx} cy={cy + 0.3} rx="0.85" ry="2.7" fill="#1a120e" />
      ) : (
        <circle cx={cx} cy={cy + 0.3} r="1.45" fill="#1a120e" />
      )}
      <circle cx={cx + 1.15} cy={cy - 1.35} r="0.85" fill="#fff" />
    </g>
  );
}

function Leg({
  className,
  origin,
  fur,
  shade,
  x,
  y,
  length,
  width,
}: {
  className: string;
  origin: string;
  fur: string;
  shade: string;
  x: number;
  y: number;
  length: number;
  width: number;
}) {
  const knee = y + length * 0.48;
  const pawY = y + length;
  return (
    <g className={`pet-leg ${className}`} style={{ transformOrigin: origin }}>
      <path
        d={`M${x} ${y}
            C ${x - width * 0.15} ${knee - 4}, ${x - width * 0.35} ${knee}, ${x - width * 0.1} ${pawY - 6}
            L ${x + width * 0.85} ${pawY - 5}
            C ${x + width * 0.95} ${knee + 2}, ${x + width * 0.7} ${knee - 2}, ${x + width} ${y + 2}
            Z`}
        fill={fur}
      />
      <ellipse cx={x + width * 0.42} cy={pawY - 1.2} rx={width * 0.72} ry="3.1" fill={shade} />
      <ellipse cx={x + width * 0.18} cy={pawY + 0.4} rx="1.15" ry="0.8" fill={shadeHex(shade, -0.15)} />
      <ellipse cx={x + width * 0.48} cy={pawY + 0.7} rx="1.15" ry="0.8" fill={shadeHex(shade, -0.15)} />
      <ellipse cx={x + width * 0.76} cy={pawY + 0.3} rx="1.1" ry="0.75" fill={shadeHex(shade, -0.15)} />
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
  const points = style === "siames" ? palette.point : bodyShade;
  const earFur = style === "siames" ? palette.point : bodyShade;
  const paw = style === "esmoquin" ? "#f7f4ef" : points;
  const fluffy = style === "esponjoso";

  return (
    <>
      <defs>
        <clipPath id={`${uid}-cat`}>
          <path d="M52 78 C50 58, 68 46, 92 48 C112 46, 128 54, 136 68 C146 62, 158 66, 162 78 C164 92, 150 104, 128 106 C104 110, 74 108, 58 98 C48 92, 48 84, 52 78 Z" />
          <ellipse cx="146" cy="62" rx={fluffy ? 24 : 21} ry={fluffy ? 20 : 18} />
        </clipPath>
      </defs>

      <path
        className="pet-tail"
        d="M54 82 C28 78, 16 58, 28 42 C34 34, 46 38, 42 50"
        fill="none"
        stroke={style === "siames" ? palette.point : bodyShade}
        strokeWidth={fluffy ? 9 : 7}
        strokeLinecap="round"
      />
      {style === "siames" ? (
        <path
          className="pet-tail"
          d="M30 46 C34 40, 42 42, 40 50"
          fill="none"
          stroke={palette.deep}
          strokeWidth="7"
          strokeLinecap="round"
        />
      ) : null}

      <Leg className="pet-leg-b" origin="78px 96px" fur={paw} shade={points} x={70} y={96} length={28} width={9} />
      <Leg className="pet-leg-a" origin="108px 98px" fur={paw} shade={points} x={102} y={98} length={26} width={8.5} />

      <path
        d="M52 78 C50 58, 68 46, 92 48 C112 46, 128 54, 136 68 C146 62, 158 66, 162 78 C164 92, 150 104, 128 106 C104 110, 74 108, 58 98 C48 92, 48 84, 52 78 Z"
        fill={bodyFur}
      />
      <ellipse cx="96" cy="92" rx="28" ry="12" fill={style === "esmoquin" ? "#f7f4ef" : palette.belly} />
      {fluffy ? <ellipse cx="118" cy="78" rx="16" ry="12" fill={palette.belly} opacity="0.85" /> : null}

      <g clipPath={`url(#${uid}-cat)`}>
        {style === "atigrado" ? <TabbyMarks color={palette.deep} /> : null}
        {style === "carey" ? <CalicoMarks cream={palette.cream} dark={palette.deep} /> : null}
        {style === "siames" ? <ellipse cx="150" cy="66" rx="16" ry="14" fill={palette.point} opacity="0.92" /> : null}
      </g>

      <ellipse cx="146" cy="62" rx={fluffy ? 24 : 21} ry={fluffy ? 20 : 18} fill={style === "siames" ? palette.point : bodyFur} />
      {fluffy ? (
        <>
          <ellipse cx="128" cy="70" rx="10" ry="8" fill={bodyFur} />
          <ellipse cx="164" cy="70" rx="9" ry="7" fill={bodyFur} />
        </>
      ) : null}

      <path d="M128 50 L122 24 L142 46 Z" fill={earFur} />
      <path d="M154 46 L168 20 L164 50 Z" fill={earFur} />
      <path d="M130 48 L126 32 L140 46 Z" fill={dead ? "#9a9188" : palette.inner} />
      <path d="M156 46 L164 30 L162 48 Z" fill={dead ? "#9a9188" : palette.inner} />

      <ellipse cx="158" cy="70" rx="10" ry="7" fill={style === "esmoquin" || style === "siames" ? palette.cream : mixHex(bodyFur, "#fff", 0.18)} />
      <Eye dead={dead} cx={140} cy={60} iris={palette.eyes} slit />
      <Eye dead={dead} cx={154} cy={60} iris={palette.eyes} slit />
      <path d="M160 68 L164 71 L160 74 Z" fill={palette.nose} />
      {eating ? (
        <ellipse className="pet-mouth" cx="162" cy="78" rx="6" ry="4.2" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M154 78 q8 4 14 0" : "M153 77 q9 6 16 -1"}
          stroke="#3b2418"
          strokeWidth="1.8"
          fill="none"
        />
      )}
      <path d="M164 70 H186 M164 74 H188 M150 72 H132 M150 75 H130" stroke={bodyShade} strokeWidth="1.05" strokeLinecap="round" />

      <Leg className="pet-leg-a" origin="86px 98px" fur={bodyFur} shade={points} x={80} y={98} length={28} width={9} />
      <Leg className="pet-leg-b" origin="122px 100px" fur={style === "esmoquin" ? "#f7f4ef" : bodyFur} shade={points} x={116} y={100} length={26} width={8.5} />
    </>
  );
}

function TabbyMarks({ color }: { color: string }) {
  return (
    <g fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" opacity="0.72">
      <path d="M70 62 q8 8 4 18" />
      <path d="M84 58 q8 10 3 22" />
      <path d="M98 58 q7 10 2 22" />
      <path d="M112 62 q6 8 2 18" />
      <path d="M136 52 q4 8 1 14" />
      <path d="M146 50 q3 8 0 14" />
      <path d="M156 52 q3 7 0 12" />
    </g>
  );
}

function CalicoMarks({ cream, dark }: { cream: string; dark: string }) {
  return (
    <g>
      <ellipse cx="78" cy="70" rx="14" ry="12" fill={cream} />
      <ellipse cx="108" cy="64" rx="12" ry="10" fill={dark} />
      <ellipse cx="128" cy="84" rx="10" ry="8" fill={cream} />
      <ellipse cx="150" cy="56" rx="8" ry="7" fill={dark} />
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
      <defs>
        <clipPath id={`${uid}-dog`}>
          <path d="M48 80 C46 58, 66 46, 92 48 C114 46, 132 56, 140 70 C154 66, 168 74, 170 86 C168 100, 150 108, 124 108 C96 112, 68 108, 54 96 C46 90, 44 86, 48 80 Z" />
        </clipPath>
      </defs>
      <path
        className="pet-tail-wag"
        d="M50 76 C30 70, 22 50, 36 42 C44 38, 50 48, 46 58"
        fill="none"
        stroke={palette.shade}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <Leg className="pet-leg-b" origin="76px 98px" fur={palette.shade} shade={palette.deep} x={68} y={98} length={28} width={10} />
      <Leg className="pet-leg-a" origin="112px 100px" fur={palette.shade} shade={palette.deep} x={106} y={100} length={26} width={9.5} />

      <path
        d="M48 80 C46 58, 66 46, 92 48 C114 46, 132 56, 140 70 C154 66, 168 74, 170 86 C168 100, 150 108, 124 108 C96 112, 68 108, 54 96 C46 90, 44 86, 48 80 Z"
        fill={palette.fur}
      />
      <ellipse cx="98" cy="94" rx="30" ry="12" fill={palette.belly} />
      <g clipPath={`url(#${uid}-dog)`}>
        <ellipse cx="86" cy="70" rx="16" ry="12" fill={palette.shade} opacity="0.28" />
      </g>

      <ellipse cx="148" cy="64" rx="22" ry="19" fill={palette.fur} />
      <ellipse cx="128" cy="68" rx="8" ry="16" fill={palette.shade} />
      <ellipse cx="166" cy="74" rx="16" ry="10" fill={palette.belly} />
      <Eye dead={dead} cx={142} cy={60} iris={palette.eyes} />
      <Eye dead={dead} cx={156} cy={60} iris={palette.eyes} />
      <ellipse cx="176" cy="72" rx="4.6" ry="3.4" fill={palette.nose} />
      {eating ? (
        <ellipse className="pet-mouth" cx="174" cy="82" rx="6.2" ry="4" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M166 82 q8 4 14 0" : "M165 81 q9 5 16 -1"}
          stroke="#3b2418"
          strokeWidth="1.8"
          fill="none"
        />
      )}
      <path d="M170 78 q6 8 2 12" stroke="#c45b62" strokeWidth="2.2" fill="none" strokeLinecap="round" />

      <Leg className="pet-leg-a" origin="86px 100px" fur={palette.fur} shade={palette.deep} x={80} y={100} length={28} width={10} />
      <Leg className="pet-leg-b" origin="124px 102px" fur={palette.fur} shade={palette.deep} x={118} y={102} length={26} width={9.5} />
    </>
  );
}

function BunnyBody({
  palette,
  dead,
  hungry,
  eating,
}: {
  palette: Palette;
  dead: boolean;
  hungry: boolean;
  eating: boolean;
}) {
  return (
    <>
      <circle cx="52" cy="92" r="9" fill={palette.belly} />
      <Leg
        className="pet-leg-hind"
        origin="78px 100px"
        fur={palette.shade}
        shade={palette.deep}
        x={66}
        y={100}
        length={24}
        width={14}
      />
      <ellipse cx="92" cy="86" rx="38" ry="24" fill={palette.fur} />
      <ellipse cx="96" cy="94" rx="22" ry="12" fill={palette.belly} />
      <circle cx="136" cy="70" r="20" fill={palette.fur} />
      <ellipse className="pet-ear" cx="126" cy="30" rx="6.5" ry="26" fill={palette.fur} />
      <ellipse className="pet-ear" cx="144" cy="26" rx="6.5" ry="28" fill={palette.fur} />
      <ellipse cx="126" cy="32" rx="2.8" ry="17" fill={palette.inner} />
      <ellipse cx="144" cy="28" rx="2.8" ry="19" fill={palette.inner} />
      <Eye dead={dead} cx={130} cy={68} iris={palette.eyes} />
      <Eye dead={dead} cx={144} cy={68} iris={palette.eyes} />
      <ellipse cx="154" cy="76" rx="3.8" ry="2.7" fill={dead ? "#8d847c" : "#e39aaa"} />
      {eating ? (
        <ellipse className="pet-mouth" cx="152" cy="84" rx="5" ry="3.4" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M146 84 q6 4 11 0" : "M145 83 q7 5 13 -1"}
          stroke="#5c463c"
          strokeWidth="1.7"
          fill="none"
        />
      )}
      <path d="M154 76 H172 M154 79 H174 M140 78 H126" stroke={palette.shade} strokeWidth="1" strokeLinecap="round" />
      <Leg
        className="pet-leg-front"
        origin="124px 96px"
        fur={palette.fur}
        shade={palette.deep}
        x={118}
        y={96}
        length={26}
        width={8}
      />
      <Leg
        className="pet-leg-front"
        origin="112px 98px"
        fur={palette.shade}
        shade={palette.deep}
        x={106}
        y={98}
        length={24}
        width={8}
      />
    </>
  );
}
