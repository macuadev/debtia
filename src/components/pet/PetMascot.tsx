"use client";

import { PetScene } from "@/components/pet/PetScene";
import { DEFAULT_PET_LOOKS, type PetKind, type PetLook, type PetMood } from "@/lib/pet";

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
  const dead = mood === "dead";
  const animal = kind === "dog" ? "perrito" : kind === "bunny" ? "conejito" : "gatito";
  const label = dead ? `El ${animal} está muerto` : `El ${animal} que come deudas`;

  return (
    <span className={`inline-flex ${preview ? "h-32 w-44" : "h-[6.2rem] w-[8.6rem]"}`}>
      <PetScene
        kind={kind}
        mood={mood}
        look={look ?? DEFAULT_PET_LOOKS[kind]}
        eating={eating}
        walking={walking}
        sitting={sitting}
        petting={petting}
        grabbing={grabbing}
        happy={happy}
        pleading={pleading}
        facing={facing}
        label={label}
      />
    </span>
  );
}
