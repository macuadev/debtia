export const PET_HUNGRY_AFTER_DAYS = 2;
export const PET_DEATH_AFTER_DAYS = 3;
export const PET_FEED_EVENT = "debtia:pet-feed";
export const PET_KIND_EVENT = "debtia:pet-kind";
export const PET_PREFS_EVENT = "debtia:pet-prefs";
export const PET_KIND_STORAGE_KEY = "debtia.petKind";
export const PET_VISIBLE_STORAGE_KEY = "debtia.petVisible";
export const PET_MINIMIZED_STORAGE_KEY = "debtia.petMinimized";
export const DEFAULT_PET_KIND = "cat" as const;
export const PET_CONGRATS_MS = 8000;

export const PET_OPTIONS = [
  { id: "cat", label: "Gatito", name: "Michi", emoji: "🐱" },
  { id: "dog", label: "Perrito", name: "Firu", emoji: "🐶" },
  { id: "bunny", label: "Conejito", name: "Copito", emoji: "🐰" },
] as const;

export type PetKind = (typeof PET_OPTIONS)[number]["id"];
export type PetMood = "waiting" | "fed" | "hungry" | "dead";

export type PetStatus = {
  mood: PetMood;
  lastPaidAt: string | null;
  daysSinceFed: number | null;
  paymentCount: number;
};

export type PetFeedDetail = {
  debtName?: string;
};

export type PetPrefs = {
  visible: boolean;
  minimized: boolean;
};

export function isPetKind(value: string | null | undefined): value is PetKind {
  return PET_OPTIONS.some((option) => option.id === value);
}

export function getPetOption(kind: PetKind) {
  return PET_OPTIONS.find((option) => option.id === kind) ?? PET_OPTIONS[0];
}

export function readStoredPetKind(): PetKind {
  if (typeof window === "undefined") return DEFAULT_PET_KIND;
  const stored = window.localStorage.getItem(PET_KIND_STORAGE_KEY);
  return isPetKind(stored) ? stored : DEFAULT_PET_KIND;
}

export function savePetKind(kind: PetKind) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PET_KIND_STORAGE_KEY, kind);
  window.dispatchEvent(new CustomEvent<PetKind>(PET_KIND_EVENT, { detail: kind }));
}

function readFlag(key: string, fallback: boolean) {
  if (typeof window === "undefined") return fallback;
  const stored = window.localStorage.getItem(key);
  if (stored === "0") return false;
  if (stored === "1") return true;
  return fallback;
}

export function readPetPrefs(): PetPrefs {
  return {
    visible: readFlag(PET_VISIBLE_STORAGE_KEY, true),
    minimized: readFlag(PET_MINIMIZED_STORAGE_KEY, false),
  };
}

export function savePetPrefs(patch: Partial<PetPrefs>) {
  if (typeof window === "undefined") return;
  const next = { ...readPetPrefs(), ...patch };
  window.localStorage.setItem(PET_VISIBLE_STORAGE_KEY, next.visible ? "1" : "0");
  window.localStorage.setItem(PET_MINIMIZED_STORAGE_KEY, next.minimized ? "1" : "0");
  window.dispatchEvent(new CustomEvent<PetPrefs>(PET_PREFS_EVENT, { detail: next }));
}

export function daysBetween(fromIsoDate: string, today = new Date()): number {
  const [year, month, day] = fromIsoDate.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return 0;
  const from = Date.UTC(year, month - 1, day);
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((now - from) / 86_400_000));
}

export function moodFromLastPayment(
  lastPaidAt: string | null,
  today = new Date(),
): Pick<PetStatus, "mood" | "daysSinceFed"> {
  if (!lastPaidAt) return { mood: "waiting", daysSinceFed: null };
  const daysSinceFed = daysBetween(lastPaidAt, today);
  if (daysSinceFed >= PET_DEATH_AFTER_DAYS) return { mood: "dead", daysSinceFed };
  if (daysSinceFed >= PET_HUNGRY_AFTER_DAYS) return { mood: "hungry", daysSinceFed };
  return { mood: "fed", daysSinceFed };
}

export function buildPetStatus(
  lastPaidAt: string | null,
  paymentCount: number,
  today = new Date(),
): PetStatus {
  return {
    lastPaidAt,
    paymentCount,
    ...moodFromLastPayment(lastPaidAt, today),
  };
}

export function feedDebtPet(detail: PetFeedDetail = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PetFeedDetail>(PET_FEED_EVENT, { detail }));
}

export function petStatusLabel(status: PetStatus, petName: string): string {
  if (status.mood === "dead") {
    return `${petName} se murió de hambre. Pagá una deuda para revivirlo.`;
  }
  if (status.mood === "hungry") {
    return `${petName} tiene hambre. Lleva ${status.daysSinceFed} días sin comer deudas.`;
  }
  if (status.mood === "waiting") {
    return `${petName} espera su primera deuda. Pagá una para alimentarlo.`;
  }
  if (status.daysSinceFed === 0) {
    return `${petName} está lleno. Hoy se comió una deuda.`;
  }
  return `${petName} está contento. Última comida: ayer.`;
}
