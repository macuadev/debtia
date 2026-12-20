import type { PetKind, PetMood } from "@/lib/pet";

type Props = {
  kind: PetKind;
  mood: PetMood;
  eating?: boolean;
  walking?: boolean;
  facing?: "left" | "right";
};

export function PetMascot({
  kind,
  mood,
  eating = false,
  walking = false,
  facing = "right",
}: Props) {
  const dead = mood === "dead";
  const hungry = mood === "hungry" || mood === "waiting";
  const motion = dead ? "pet-lie" : eating ? "pet-eat" : walking ? "pet-walk" : "pet-idle";

  return (
    <svg
      viewBox="0 0 180 120"
      className={`h-[4.6rem] w-[6.8rem] ${dead ? "opacity-80 grayscale" : ""} ${motion}`}
      style={{ transform: facing === "left" ? "scaleX(-1)" : undefined }}
      role="img"
      aria-label={labelFor(kind, dead)}
    >
      <ellipse cx="88" cy="108" rx="46" ry="5" fill="rgba(0,0,0,0.22)" />
      {kind === "dog" ? <DogBody dead={dead} hungry={hungry} eating={eating} /> : null}
      {kind === "bunny" ? <BunnyBody dead={dead} hungry={hungry} eating={eating} /> : null}
      {kind === "cat" ? <CatBody dead={dead} hungry={hungry} eating={eating} /> : null}
    </svg>
  );
}

function labelFor(kind: PetKind, dead: boolean) {
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  return dead ? `El ${animal} está muerto` : `El ${animal} que come deudas`;
}

function Eye({ dead, cx, cy }: { dead: boolean; cx: number; cy: number }) {
  if (dead) {
    return (
      <path
        d={`M${cx - 4} ${cy - 4} l8 8 M${cx + 4} ${cy - 4} l-8 8`}
        stroke="#2a211c"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g className="pet-blink">
      <ellipse cx={cx} cy={cy} rx="3.4" ry="4.2" fill="#1c140f" />
      <circle cx={cx + 1.1} cy={cy - 1.3} r="1.1" fill="#fff" />
    </g>
  );
}

function CatBody({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#8d8680" : "#e39a55";
  const shade = dead ? "#746d67" : "#c67d3d";
  const belly = dead ? "#b7b0a8" : "#f3d2ae";
  return (
    <>
      <path className="pet-tail" d="M42 72 C18 62, 16 38, 34 34" fill="none" stroke={shade} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="86" cy="74" rx="40" ry="22" fill={fur} />
      <ellipse cx="90" cy="80" rx="24" ry="12" fill={belly} />
      <circle cx="128" cy="58" r="22" fill={fur} />
      <path d="M112 44 L108 22 L124 40 Z" fill={shade} />
      <path d="M136 42 L148 20 L146 44 Z" fill={shade} />
      <path d="M114 42 L112 28 L122 40 Z" fill={dead ? "#9a9188" : "#f0c2a0"} />
      <path d="M138 40 L146 26 L144 42 Z" fill={dead ? "#9a9188" : "#f0c2a0"} />
      <Eye dead={dead} cx={124} cy={56} />
      <Eye dead={dead} cx={138} cy={56} />
      <ellipse cx="146" cy="64" rx="4.2" ry="3" fill={dead ? "#6a615a" : "#d9786c"} />
      {eating ? (
        <ellipse className="pet-mouth" cx="148" cy="72" rx="6" ry="4.5" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M140 72 q8 5 14 0" : "M139 71 q9 6 16 -1"}
          stroke="#3b2418"
          strokeWidth="2"
          fill="none"
        />
      )}
      <path d="M150 64 H166 M150 68 H168 M142 66 H128" stroke={shade} strokeWidth="1.2" />
      <g className="pet-legs" fill={shade}>
        <rect x="62" y="88" width="8" height="16" rx="3" />
        <rect x="78" y="90" width="8" height="15" rx="3" />
        <rect x="98" y="88" width="8" height="16" rx="3" />
        <rect x="114" y="90" width="8" height="15" rx="3" />
      </g>
    </>
  );
}

function DogBody({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#8a8178" : "#c4844c";
  const shade = dead ? "#6d655e" : "#8f542c";
  const muzzle = dead ? "#c2bab2" : "#efd3b4";
  return (
    <>
      <path className="pet-tail" d="M40 68 C22 52, 28 36, 42 42" fill="none" stroke={shade} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="84" cy="74" rx="42" ry="23" fill={fur} />
      <ellipse cx="88" cy="80" rx="24" ry="12" fill={muzzle} />
      <circle cx="128" cy="58" r="22" fill={fur} />
      <ellipse cx="112" cy="62" rx="8" ry="16" fill={shade} />
      <ellipse cx="140" cy="70" rx="14" ry="9" fill={muzzle} />
      <Eye dead={dead} cx={124} cy={54} />
      <Eye dead={dead} cx={136} cy={54} />
      <ellipse cx="150" cy="68" rx="4.5" ry="3.4" fill="#2a211c" />
      {eating ? (
        <ellipse className="pet-mouth" cx="150" cy="76" rx="6" ry="4" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M144 76 q7 4 12 0" : "M143 75 q8 5 14 -1"}
          stroke="#3b2418"
          strokeWidth="2"
          fill="none"
        />
      )}
      <g className="pet-legs" fill={shade}>
        <rect x="58" y="88" width="9" height="17" rx="3" />
        <rect x="76" y="90" width="9" height="15" rx="3" />
        <rect x="98" y="88" width="9" height="17" rx="3" />
        <rect x="116" y="90" width="9" height="15" rx="3" />
      </g>
    </>
  );
}

function BunnyBody({ dead, hungry, eating }: { dead: boolean; hungry: boolean; eating: boolean }) {
  const fur = dead ? "#c4beb7" : "#f3eee8";
  const shade = dead ? "#9d968f" : "#e4d8cc";
  const ear = dead ? "#b7aea6" : "#efc3ce";
  return (
    <>
      <circle cx="48" cy="78" r="8" fill={shade} />
      <ellipse cx="86" cy="78" rx="36" ry="22" fill={fur} />
      <circle cx="124" cy="64" r="20" fill={fur} />
      <ellipse className="pet-ear" cx="116" cy="28" rx="6" ry="24" fill={fur} />
      <ellipse className="pet-ear" cx="132" cy="26" rx="6" ry="26" fill={fur} />
      <ellipse cx="116" cy="30" rx="2.6" ry="16" fill={ear} />
      <ellipse cx="132" cy="28" rx="2.6" ry="18" fill={ear} />
      <Eye dead={dead} cx={120} cy={62} />
      <Eye dead={dead} cx={132} cy={62} />
      <ellipse cx="140" cy="70" rx="3.6" ry="2.6" fill={dead ? "#8d847c" : "#e39aaa"} />
      {eating ? (
        <ellipse className="pet-mouth" cx="140" cy="76" rx="5" ry="3.6" fill="#3b2418" />
      ) : (
        <path
          className="pet-mouth"
          d={hungry ? "M134 76 q6 4 11 0" : "M133 75 q7 5 13 -1"}
          stroke="#5c463c"
          strokeWidth="1.8"
          fill="none"
        />
      )}
      <g className="pet-legs" fill={shade}>
        <rect x="66" y="92" width="8" height="14" rx="3" />
        <rect x="84" y="94" width="8" height="12" rx="3" />
        <rect x="100" y="92" width="8" height="14" rx="3" />
        <rect x="116" y="94" width="8" height="12" rx="3" />
      </g>
    </>
  );
}
