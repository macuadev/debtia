import type { PetKind, PetMood } from "@/lib/pet";

type Props = {
  kind: PetKind;
  mood: PetMood;
  eating?: boolean;
};

export function PetMascot({ kind, mood, eating = false }: Props) {
  const dead = mood === "dead";
  const hungry = mood === "hungry" || mood === "waiting";
  const motion = dead ? "" : eating ? "pet-chomp" : "pet-bob";

  return (
    <svg
      viewBox="0 0 160 140"
      className={`h-28 w-32 ${dead ? "opacity-80 grayscale" : ""} ${motion}`}
      role="img"
      aria-label={labelFor(kind, dead)}
    >
      <ellipse cx="80" cy="128" rx="42" ry="6" fill="rgba(0,0,0,0.28)" />
      {kind === "dog" ? <DogFace dead={dead} hungry={hungry} eating={eating} /> : null}
      {kind === "bunny" ? <BunnyFace dead={dead} hungry={hungry} eating={eating} /> : null}
      {kind === "cat" ? <CatFace dead={dead} hungry={hungry} eating={eating} /> : null}
      {!dead && mood === "fed" ? (
        <text x="18" y="28" fontSize="16">
          ✨
        </text>
      ) : null}
      {hungry && !dead ? (
        <text x="18" y="28" fontSize="16">
          💧
        </text>
      ) : null}
    </svg>
  );
}

function labelFor(kind: PetKind, dead: boolean) {
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  return dead ? `El ${animal} está muerto` : `El ${animal} que come deudas`;
}

function Eyes({ dead, cx1, cx2, cy }: { dead: boolean; cx1: number; cx2: number; cy: number }) {
  if (dead) {
    return (
      <>
        <path d={`M${cx1 - 5} ${cy - 5} l10 10 M${cx1 + 5} ${cy - 5} l-10 10`} stroke="#2a211c" strokeWidth="3" strokeLinecap="round" />
        <path d={`M${cx2 - 5} ${cy - 5} l10 10 M${cx2 + 5} ${cy - 5} l-10 10`} stroke="#2a211c" strokeWidth="3" strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      <circle cx={cx1} cy={cy} r="4.2" fill="#1c140f" />
      <circle cx={cx2} cy={cy} r="4.2" fill="#1c140f" />
      <circle cx={cx1 + 1.3} cy={cy - 1.3} r="1.3" fill="#fff" />
      <circle cx={cx2 + 1.3} cy={cy - 1.3} r="1.3" fill="#fff" />
    </>
  );
}

function Mouth({ dead, hungry, eating, x, y }: { dead: boolean; hungry: boolean; eating: boolean; x: number; y: number }) {
  if (dead) return <path d={`M${x - 8} ${y} q8 4 16 0`} stroke="#2a211c" strokeWidth="2.4" fill="none" />;
  if (eating) return <ellipse cx={x} cy={y + 2} rx="8" ry="6" fill="#3b2418" />;
  if (hungry) return <path d={`M${x - 8} ${y} q8 6 16 0`} stroke="#3b2418" strokeWidth="2.4" fill="none" />;
  return <path d={`M${x - 10} ${y - 1} q10 8 20 0`} stroke="#3b2418" strokeWidth="2.4" fill="none" />;
}

function CatFace({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#8b847c" : "#f0a35a";
  const ear = dead ? "#6f6862" : "#d9843d";
  return (
    <>
      <ellipse cx="80" cy="88" rx="40" ry="30" fill={fur} />
      <circle cx="80" cy="62" r="30" fill={fur} />
      <path d="M54 48 L48 18 L72 40 Z" fill={ear} />
      <path d="M106 48 L112 18 L88 40 Z" fill={ear} />
      <path d="M56 44 L54 26 L68 40 Z" fill={dead ? "#9a9188" : "#f6c7a1"} />
      <path d="M104 44 L106 26 L92 40 Z" fill={dead ? "#9a9188" : "#f6c7a1"} />
      <Eyes dead={dead} cx1={68} cx2={92} cy={60} />
      <ellipse cx="80" cy="72" rx="5" ry="3.5" fill={dead ? "#5c534c" : "#e07a6a"} />
      <Mouth dead={dead} hungry={hungry} eating={eating} x={80} y={80} />
      <path d="M50 74 H28 M50 80 H26 M110 74 H132 M110 80 H134" stroke={dead ? "#5c534c" : "#8a5a32"} strokeWidth="1.6" />
      <ellipse cx="58" cy="112" rx="9" ry="6" fill={ear} />
      <ellipse cx="102" cy="112" rx="9" ry="6" fill={ear} />
    </>
  );
}

function DogFace({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#8a8178" : "#c9844a";
  const ear = dead ? "#6d655e" : "#8d5528";
  return (
    <>
      <ellipse cx="80" cy="90" rx="42" ry="30" fill={fur} />
      <circle cx="80" cy="64" r="30" fill={fur} />
      <ellipse cx="50" cy="58" rx="12" ry="20" fill={ear} />
      <ellipse cx="110" cy="58" rx="12" ry="20" fill={ear} />
      <ellipse cx="80" cy="76" rx="16" ry="12" fill={dead ? "#b0a79e" : "#f0d2b0"} />
      <Eyes dead={dead} cx1={68} cx2={92} cy={60} />
      <ellipse cx="80" cy="74" rx="6" ry="4.5" fill="#2a211c" />
      <Mouth dead={dead} hungry={hungry} eating={eating} x={80} y={84} />
      <ellipse cx="56" cy="114" rx="10" ry="6" fill={ear} />
      <ellipse cx="104" cy="114" rx="10" ry="6" fill={ear} />
    </>
  );
}

function BunnyFace({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#b7b1aa" : "#f4efe8";
  const ear = dead ? "#9a938c" : "#e7b7c4";
  return (
    <>
      <ellipse cx="80" cy="92" rx="38" ry="28" fill={fur} />
      <circle cx="80" cy="68" r="28" fill={fur} />
      <ellipse cx="62" cy="28" rx="9" ry="26" fill={fur} />
      <ellipse cx="98" cy="28" rx="9" ry="26" fill={fur} />
      <ellipse cx="62" cy="30" rx="4.5" ry="18" fill={ear} />
      <ellipse cx="98" cy="30" rx="4.5" ry="18" fill={ear} />
      <Eyes dead={dead} cx1={70} cx2={90} cy={66} />
      <ellipse cx="80" cy="76" rx="5" ry="3.5" fill={dead ? "#8a7f78" : "#e39aaa"} />
      <Mouth dead={dead} hungry={hungry} eating={eating} x={80} y={84} />
      <ellipse cx="58" cy="114" rx="9" ry="6" fill={dead ? "#9a938c" : "#e6ddd4"} />
      <ellipse cx="102" cy="114" rx="9" ry="6" fill={dead ? "#9a938c" : "#e6ddd4"} />
    </>
  );
}
