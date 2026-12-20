export const PET_HUNGRY_AFTER_DAYS = 2;
export const PET_DEATH_AFTER_DAYS = 3;
export const PET_FEED_EVENT = "debtia:pet-feed";
export const PET_KIND_EVENT = "debtia:pet-kind";
export const PET_PREFS_EVENT = "debtia:pet-prefs";
export const PET_APPEARANCE_EVENT = "debtia:pet-appearance";
export const PET_KIND_STORAGE_KEY = "debtia.petKind";
export const PET_VISIBLE_STORAGE_KEY = "debtia.petVisible";
export const PET_MINIMIZED_STORAGE_KEY = "debtia.petMinimized";
export const PET_APPEARANCE_STORAGE_KEY = "debtia.petLook";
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
  paidThisMonth: number;
  unpaidThisMonth: number;
  happy: boolean;
  begging: boolean;
  dueSoon: boolean;
  size: number;
  carried: number;
};

export type PetCareStats = {
  paidThisMonth: number;
  unpaidThisMonth: number;
  paymentsThisMonth: number;
  carried: number;
  dueSoon: boolean;
};

export type PetFeedDetail = {
  debtName?: string;
  originX?: number;
  originY?: number;
};

export type PetPrefs = {
  visible: boolean;
  minimized: boolean;
};

export const CAT_STYLES = [
  { id: "clasico", label: "Clásico" },
  { id: "atigrado", label: "Atigrado" },
  { id: "esmoquin", label: "Esmoquin" },
  { id: "siames", label: "Siamés" },
  { id: "carey", label: "Carey" },
  { id: "esponjoso", label: "Esponjoso" },
] as const;

export type CatStyle = (typeof CAT_STYLES)[number]["id"];

export type PetLook = {
  fur: string;
  eyes: string;
  catStyle: CatStyle;
};

export type PetLooks = Record<PetKind, PetLook>;

export const FUR_SWATCHES = [
  { id: "naranja", label: "Naranja", value: "#e39a55" },
  { id: "canela", label: "Canela", value: "#c4844c" },
  { id: "marron", label: "Marrón", value: "#8a5a3b" },
  { id: "crema", label: "Crema", value: "#e7d3b0" },
  { id: "gris", label: "Gris", value: "#8d9298" },
  { id: "negro", label: "Negro", value: "#2f2c2a" },
  { id: "blanco", label: "Blanco", value: "#f4f1ec" },
  { id: "lila", label: "Lila", value: "#b7a3c9" },
] as const;

export const EYE_SWATCHES = [
  { id: "ambar", label: "Ámbar", value: "#d39a2e" },
  { id: "verde", label: "Verde", value: "#6f9a45" },
  { id: "azul", label: "Azul", value: "#4f86b8" },
  { id: "miel", label: "Miel", value: "#b56a2b" },
  { id: "cobre", label: "Cobre", value: "#a85a32" },
  { id: "gris", label: "Gris", value: "#7d8b86" },
  { id: "oscuro", label: "Oscuro", value: "#2a211c" },
] as const;

export const DEFAULT_PET_LOOKS: PetLooks = {
  cat: { fur: "#e39a55", eyes: "#d39a2e", catStyle: "clasico" },
  dog: { fur: "#c4844c", eyes: "#5c3b24", catStyle: "clasico" },
  bunny: { fur: "#f3eee8", eyes: "#7a4554", catStyle: "clasico" },
};

export function isCatStyle(value: string | null | undefined): value is CatStyle {
  return CAT_STYLES.some((style) => style.id === value);
}

export function normalizeHex(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const raw = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
  }
  return fallback;
}

function hexToRgb(hex: string) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

function clampByte(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(normalizeHex(from, "#000000"));
  const b = hexToRgb(normalizeHex(to, "#000000"));
  const t = Math.max(0, Math.min(1, amount));
  const channel = (start: number, end: number) =>
    clampByte(start + (end - start) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(a.r, b.r)}${channel(a.g, b.g)}${channel(a.b, b.b)}`;
}

export function shadeHex(hex: string, amount: number): string {
  return amount >= 0 ? mixHex(hex, "#ffffff", amount) : mixHex(hex, "#1a120e", -amount);
}

function defaultLook(kind: PetKind): PetLook {
  return { ...DEFAULT_PET_LOOKS[kind] };
}

function parseLook(kind: PetKind, value: unknown): PetLook {
  const fallback = defaultLook(kind);
  if (!value || typeof value !== "object") return fallback;
  const record = value as Partial<PetLook>;
  return {
    fur: normalizeHex(record.fur, fallback.fur),
    eyes: normalizeHex(record.eyes, fallback.eyes),
    catStyle: isCatStyle(record.catStyle) ? record.catStyle : fallback.catStyle,
  };
}

export function readPetLooks(): PetLooks {
  const defaults: PetLooks = {
    cat: defaultLook("cat"),
    dog: defaultLook("dog"),
    bunny: defaultLook("bunny"),
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(PET_APPEARANCE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<PetKind, unknown>>;
    return {
      cat: parseLook("cat", parsed.cat),
      dog: parseLook("dog", parsed.dog),
      bunny: parseLook("bunny", parsed.bunny),
    };
  } catch {
    return defaults;
  }
}

export function readPetLook(kind: PetKind = readStoredPetKind()): PetLook {
  return readPetLooks()[kind];
}

export function petLooksSnapshot(): string {
  return JSON.stringify(readPetLooks());
}

export function defaultPetLooksSnapshot(): string {
  return JSON.stringify(DEFAULT_PET_LOOKS);
}

export function savePetLook(kind: PetKind, patch: Partial<PetLook>) {
  if (typeof window === "undefined") return;
  const current = readPetLooks();
  const nextLook = parseLook(kind, { ...current[kind], ...patch });
  const next: PetLooks = { ...current, [kind]: nextLook };
  window.localStorage.setItem(PET_APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<PetLooks>(PET_APPEARANCE_EVENT, { detail: next }));
}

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

export function previousYearMonth(year: number, month: number) {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function petSizeFromPayments(paymentsThisMonth: number) {
  if (paymentsThisMonth <= 0) return 0.72;
  return Math.min(1.38, 0.86 + paymentsThisMonth * 0.08);
}

export function buildPetStatus(
  lastPaidAt: string | null,
  paymentCount: number,
  today = new Date(),
  care: PetCareStats = { paidThisMonth: 0, unpaidThisMonth: 0, paymentsThisMonth: 0, carried: 0, dueSoon: false },
): PetStatus {
  const base = moodFromLastPayment(lastPaidAt, today);
  const unfedThisMonth = care.paymentsThisMonth <= 0;
  const fedToday = base.daysSinceFed === 0 && base.mood !== "dead";
  const needsCare = unfedThisMonth || care.unpaidThisMonth >= 3;
  const mood: PetMood =
    base.mood === "dead" ? "dead" : fedToday ? "fed" : needsCare ? "hungry" : base.mood;
  const happy = !unfedThisMonth && care.unpaidThisMonth === 0 && care.paidThisMonth > 0;
  const begging = mood !== "dead" && !fedToday && needsCare;
  return {
    lastPaidAt,
    paymentCount,
    daysSinceFed: base.daysSinceFed,
    mood,
    paidThisMonth: care.paidThisMonth,
    unpaidThisMonth: care.unpaidThisMonth,
    happy,
    begging,
    dueSoon: mood !== "dead" && care.dueSoon,
    size: petSizeFromPayments(care.paymentsThisMonth),
    carried: care.carried,
  };
}

export function feedDebtPet(detail: PetFeedDetail = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PetFeedDetail>(PET_FEED_EVENT, { detail }));
}

export function feedOrigin(element: HTMLElement | null | undefined): Pick<PetFeedDetail, "originX" | "originY"> {
  if (!element) return {};
  const rect = element.getBoundingClientRect();
  return {
    originX: rect.left + rect.width / 2,
    originY: rect.top + rect.height / 2,
  };
}

export function petStatusLabel(status: PetStatus, petName: string): string {
  if (status.mood === "dead") {
    return `${petName} se murió de hambre. Pagá una deuda para revivirlo.`;
  }
  if (status.begging) {
    return `${petName} pide comida. Tiene hambre y quiere que pagues una deuda.`;
  }
  if (status.happy) {
    return `${petName} está contento. Este mes ya se comió ${status.paidThisMonth} deudas.`;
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
