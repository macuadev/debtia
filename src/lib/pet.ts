import { daysUntilDue } from "@/lib/money";

export const PET_HUNGRY_AFTER_DAYS = 2;
export const PET_DEATH_AFTER_DAYS = 3;
export const PET_FEED_EVENT = "debtia:pet-feed";
export const PET_KIND_EVENT = "debtia:pet-kind";
export const PET_PREFS_EVENT = "debtia:pet-prefs";
export const PET_APPEARANCE_EVENT = "debtia:pet-appearance";
export const PET_STYLES_EVENT = "debtia:pet-styles";
export const PET_NAMES_EVENT = "debtia:pet-names";
export const PET_BOWL_EVENT = "debtia:pet-bowl";
export const PET_SCALE_EVENT = "debtia:pet-scale";
export const PET_KIND_STORAGE_KEY = "debtia.petKind";
export const PET_VISIBLE_STORAGE_KEY = "debtia.petVisible";
export const PET_MINIMIZED_STORAGE_KEY = "debtia.petMinimized";
export const PET_APPEARANCE_STORAGE_KEY = "debtia.petLook";
export const PET_STYLES_STORAGE_KEY = "debtia.petStyles";
export const PET_NAMES_STORAGE_KEY = "debtia.petNames";
export const PET_BOWL_STORAGE_KEY = "debtia.petBowl";
export const PET_SCALE_STORAGE_KEY = "debtia.petScale";
export const DEFAULT_PET_KIND = "cat" as const;
export const PET_CONGRATS_MS = 8000;
export const PET_EAT_MS = 3200;
export const PET_NAME_MAX = 20;
export const BOWL_NAME_MAX = 12;
export const BOWL_DRAWING_MAX = 600_000;
export const BOWL_SCALE_MIN = 0.2;
export const BOWL_SCALE_MAX = 1.4;
export const PET_DRAWING_MAX = 280_000;
export const PET_FACE_MAX = 220_000;
export const PET_DETAIL_MAX = 520_000;
export const PET_SCALE_MIN = 0.1;
export const PET_SCALE_MAX = 1.15;
export const PET_DUE_SOON_DAYS = 5;

export const PET_OPTIONS = [
  { id: "cat", label: "Gatito", name: "Michi", emoji: "🐱" },
  { id: "dog", label: "Perrito", name: "Firu", emoji: "🐶" },
  { id: "bunny", label: "Conejito", name: "Copito", emoji: "🐰" },
] as const;

export type PetKind = (typeof PET_OPTIONS)[number]["id"];
export type PetMood = "waiting" | "fed" | "hungry" | "dead";

export type PetPaymentAlert = {
  name: string;
  dueDate: string;
  days: number;
};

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
  alerts: PetPaymentAlert[];
  size: number;
  fullness: number;
  carried: number;
};

export type PetCareStats = {
  paidThisMonth: number;
  unpaidThisMonth: number;
  paymentsThisMonth: number;
  carried: number;
  dueSoon: boolean;
  alerts: PetPaymentAlert[];
};

export type PetNames = Record<PetKind, string>;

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
  { id: "clasico", label: "Clásico", fur: "#e39a55", pattern: "liso", portrait: true },
  { id: "atigrado", label: "Atigrado", fur: "#d7b48a", pattern: "rayas", portrait: true },
  { id: "esmoquin", label: "Esmoquin", fur: "#4a433e", pattern: "bicolor", portrait: true },
  { id: "siames", label: "Siamés", fur: "#f3eadc", pattern: "liso", portrait: true },
  { id: "carey", label: "Carey", fur: "#e0a066", pattern: "carey", portrait: true },
  { id: "esponjoso", label: "Esponjoso", fur: "#f6e2cc", pattern: "liso", portrait: true },
  { id: "negro", label: "Negro", fur: "#2f2c2a", pattern: "liso", portrait: false },
  { id: "blanco", label: "Blanco", fur: "#f4f1ec", pattern: "liso", portrait: false },
  { id: "gris", label: "Gris", fur: "#8d9298", pattern: "liso", portrait: false },
  { id: "crema", label: "Crema", fur: "#e7d3b0", pattern: "liso", portrait: false },
  { id: "chocolate", label: "Chocolate", fur: "#6b4332", pattern: "liso", portrait: false },
  { id: "canela", label: "Canela", fur: "#c4844c", pattern: "liso", portrait: false },
  { id: "azul", label: "Azul ruso", fur: "#7f8b99", pattern: "liso", portrait: false },
  { id: "lila", label: "Lila", fur: "#b7a3c9", pattern: "liso", portrait: false },
  { id: "humo", label: "Humo", fur: "#6f6762", pattern: "manchas", portrait: false },
  { id: "nieve", label: "Nieve", fur: "#f7f4ef", pattern: "bicolor", portrait: false },
  { id: "rayado", label: "Rayado", fur: "#c9844a", pattern: "rayas", portrait: false },
  { id: "manchado", label: "Manchado", fur: "#d8c2a4", pattern: "manchas", portrait: false },
  { id: "tricolor", label: "Tricolor", fur: "#f0e2cc", pattern: "tricolor", portrait: false },
  { id: "puntos", label: "Con puntos", fur: "#e7d3b0", pattern: "puntos", portrait: false },
  { id: "carbon", label: "Carbón", fur: "#3a3532", pattern: "liso", portrait: false },
  { id: "miel", label: "Miel", fur: "#e0b15a", pattern: "liso", portrait: false },
] as const;

export type CatStyle = (typeof CAT_STYLES)[number]["id"];

export const CAT_STYLE_PORTRAITS = new Set<string>(
  CAT_STYLES.filter((style) => style.portrait && style.id !== "clasico").map((style) => style.id),
);

export const PET_PATTERNS = [
  { id: "liso", label: "Liso" },
  { id: "manchas", label: "Manchas" },
  { id: "puntos", label: "Puntos" },
  { id: "bicolor", label: "Bicolor" },
  { id: "tricolor", label: "Tricolor" },
  { id: "rayas", label: "Rayas" },
  { id: "carey", label: "Carey" },
] as const;

export type PetPattern = (typeof PET_PATTERNS)[number]["id"];

export const DOG_MODELS = ["labrador", "golden", "salchicha"] as const;
export type DogModel = (typeof DOG_MODELS)[number];

export const DOG_BREEDS = [
  { id: "labrador", label: "Labrador", model: "labrador", fur: "#c4844c", pattern: "liso", scale: 1 },
  { id: "golden", label: "Golden", model: "golden", fur: "#e0b15a", pattern: "liso", scale: 1 },
  { id: "salchicha", label: "Salchicha", model: "salchicha", fur: "#8a5a3b", pattern: "liso", scale: 0.86 },
  { id: "beagle", label: "Beagle", model: "labrador", fur: "#d8c2a4", pattern: "tricolor", scale: 0.9 },
  { id: "husky", label: "Husky", model: "labrador", fur: "#d9dde3", pattern: "bicolor", scale: 1.02 },
  { id: "pastor", label: "Pastor alemán", model: "labrador", fur: "#c4844c", pattern: "manchas", scale: 1.06 },
  { id: "border", label: "Border collie", model: "labrador", fur: "#f4f1ec", pattern: "bicolor", scale: 0.96 },
  { id: "dalmata", label: "Dálmata", model: "labrador", fur: "#f7f4ef", pattern: "puntos", scale: 1 },
  { id: "rottweiler", label: "Rottweiler", model: "labrador", fur: "#3a3532", pattern: "manchas", scale: 1.08 },
  { id: "corgi", label: "Corgi", model: "salchicha", fur: "#e0a066", pattern: "bicolor", scale: 0.78 },
  { id: "pug", label: "Pug", model: "labrador", fur: "#e7d3b0", pattern: "liso", scale: 0.72 },
  { id: "chihuahua", label: "Chihuahua", model: "salchicha", fur: "#e7d3b0", pattern: "liso", scale: 0.62 },
  { id: "caniche", label: "Caniche", model: "golden", fur: "#f4f1ec", pattern: "liso", scale: 0.84 },
  { id: "shiba", label: "Shiba", model: "labrador", fur: "#e0a066", pattern: "bicolor", scale: 0.88 },
  { id: "boxer", label: "Bóxer", model: "labrador", fur: "#c4844c", pattern: "bicolor", scale: 1.04 },
  { id: "doberman", label: "Dóberman", model: "labrador", fur: "#2f2c2a", pattern: "manchas", scale: 1.05 },
  { id: "sanbernardo", label: "San Bernardo", model: "golden", fur: "#e7d3b0", pattern: "manchas", scale: 1.12 },
  { id: "bulldog", label: "Bulldog", model: "labrador", fur: "#f0e2cc", pattern: "manchas", scale: 0.8 },
] as const;

export type DogBreed = (typeof DOG_BREEDS)[number]["id"];

export const PET_ZONES = [
  { id: "paws", label: "Patas" },
  { id: "ears", label: "Orejas" },
  { id: "back", label: "Espalda" },
  { id: "head", label: "Cabeza" },
  { id: "tail", label: "Cola" },
  { id: "body", label: "Cuerpo" },
] as const;

export type PetZone = (typeof PET_ZONES)[number]["id"];
/** Hex color per body zone. A missing zone keeps the fur. */
export type PetZones = Partial<Record<PetZone, string>>;

export type PetLook = {
  fur: string;
  catStyle: CatStyle;
  pattern: PetPattern;
  dogBreed: DogBreed;
  zones?: PetZones;
  /** PNG data URL painted over the back. */
  drawing?: string;
  /** Circular PNG portrait mapped onto the head in 3D. */
  face?: string;
  /** PNG data URL of freehand detail paint in the model UV atlas. */
  detail?: string;
  /** 2 means fur already stores the coat color of a named cat style. */
  coat?: number;
};

export type PetLooks = Record<PetKind, PetLook>;

export const BOWL_MODELS = [
  { id: "clasico", label: "Clásico", hint: "El platito de siempre." },
  { id: "alto", label: "Alto", hint: "Paredes más altas, ideal para dibujar." },
  { id: "ancho", label: "Ancho", hint: "Más abierto y bajito." },
  { id: "plato", label: "Plato", hint: "Forma baja, tipo plato llano." },
] as const;

export type BowlModel = (typeof BOWL_MODELS)[number]["id"];

export type BowlLook = {
  color: string;
  letterColor: string;
  name: string;
  drawing: string;
  scale: number;
  model: BowlModel;
};

export const DEFAULT_BOWL_LOOK: BowlLook = {
  color: "#f3eee6",
  letterColor: "#6a3d28",
  name: "",
  drawing: "",
  scale: 1,
  model: "clasico",
};

/** Ready-made looks; the drawing is generated when the preset is applied. */
export const BOWL_PRESETS = [
  {
    id: "corazones",
    label: "Corazones",
    color: "#e7b7c4",
    letterColor: "#8d4450",
    model: "clasico" as BowlModel,
    pattern: "hearts" as const,
  },
  {
    id: "huellas",
    label: "Huellas",
    color: "#f3eee6",
    letterColor: "#6a3d28",
    model: "ancho" as BowlModel,
    pattern: "paws" as const,
  },
  {
    id: "estrellas",
    label: "Estrellas",
    color: "#3d4654",
    letterColor: "#f7f4ef",
    model: "alto" as BowlModel,
    pattern: "stars" as const,
  },
  {
    id: "fiesta",
    label: "Fiesta",
    color: "#b7d7c5",
    letterColor: "#3d4654",
    model: "plato" as BowlModel,
    pattern: "party" as const,
  },
  {
    id: "limpio",
    label: "Limpio",
    color: "#f7f4ef",
    letterColor: "#6a3d28",
    model: "clasico" as BowlModel,
    pattern: "none" as const,
  },
] as const;

export type BowlPresetId = (typeof BOWL_PRESETS)[number]["id"];
export type BowlPresetPattern = (typeof BOWL_PRESETS)[number]["pattern"];

export const BOWL_SWATCHES = [
  { id: "crema", label: "Crema", value: "#f3eee6" },
  { id: "blanco", label: "Blanco", value: "#f7f4ef" },
  { id: "celeste", label: "Celeste", value: "#9ec4d8" },
  { id: "rosa", label: "Rosa", value: "#e7b7c4" },
  { id: "menta", label: "Menta", value: "#b7d7c5" },
  { id: "arena", label: "Arena", value: "#e2c7a4" },
  { id: "noche", label: "Noche", value: "#3d4654" },
  { id: "bordo", label: "Bordó", value: "#8d4450" },
] as const;

export function isBowlModel(value: string | null | undefined): value is BowlModel {
  return BOWL_MODELS.some((model) => model.id === value);
}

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

export const DEFAULT_PET_LOOKS: PetLooks = {
  cat: { fur: "#e39a55", catStyle: "clasico", pattern: "liso", dogBreed: "labrador" },
  dog: { fur: "#c4844c", catStyle: "clasico", pattern: "liso", dogBreed: "labrador" },
  bunny: { fur: "#f3eee8", catStyle: "clasico", pattern: "liso", dogBreed: "labrador" },
};

export function isCatStyle(value: string | null | undefined): value is CatStyle {
  return CAT_STYLES.some((style) => style.id === value);
}

export function isPetPattern(value: string | null | undefined): value is PetPattern {
  return PET_PATTERNS.some((pattern) => pattern.id === value);
}

export function isDogBreed(value: string | null | undefined): value is DogBreed {
  return DOG_BREEDS.some((breed) => breed.id === value);
}

export function getCatStyle(id: CatStyle) {
  return CAT_STYLES.find((style) => style.id === id) ?? CAT_STYLES[0];
}

export function getDogBreed(id: DogBreed) {
  return DOG_BREEDS.find((breed) => breed.id === id) ?? DOG_BREEDS[0];
}

export function dogModel(breed: DogBreed): DogModel {
  return getDogBreed(breed).model;
}

export function dogScale(breed: DogBreed) {
  return getDogBreed(breed).scale;
}

export function lookFromCatStyle(id: CatStyle): Partial<PetLook> {
  const style = getCatStyle(id);
  return { catStyle: style.id, fur: style.fur, pattern: style.pattern, zones: emptyZones() };
}

export function lookFromDogBreed(id: DogBreed): Partial<PetLook> {
  const breed = getDogBreed(id);
  return { dogBreed: breed.id, fur: breed.fur, pattern: breed.pattern, zones: emptyZones() };
}

function emptyZones(): PetZones {
  return { paws: "", ears: "", back: "", head: "", tail: "", body: "" };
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

function defaultLook(kind: PetKind): PetLook {
  return { ...DEFAULT_PET_LOOKS[kind] };
}

function parseZones(value: unknown): PetZones | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const zones: PetZones = {};
  for (const { id } of PET_ZONES) {
    const raw = record[id];
    const color = typeof raw === "string" ? normalizeHex(raw, "") : "";
    if (color) zones[id] = color;
  }
  return Object.keys(zones).length ? zones : undefined;
}

export function normalizePetDrawing(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("data:image/png;base64,")) return "";
  return value.length > PET_DRAWING_MAX ? "" : value;
}

export function normalizePetFace(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("data:image/png;base64,")) return "";
  return value.length > PET_FACE_MAX ? "" : value;
}

export function normalizePetDetail(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("data:image/png;base64,")) return "";
  return value.length > PET_DETAIL_MAX ? "" : value;
}

function parseLook(kind: PetKind, value: unknown): PetLook {
  const fallback = defaultLook(kind);
  if (!value || typeof value !== "object") return fallback;
  const record = value as Partial<PetLook>;
  const catStyle = isCatStyle(record.catStyle) ? record.catStyle : fallback.catStyle;
  let fur = normalizeHex(record.fur, fallback.fur);
  const coat = record.coat === 2 ? 2 : undefined;
  // Older saves kept the default orange fur and painted named cat styles with a fixed tint.
  if (kind === "cat" && coat !== 2 && catStyle !== "clasico" && fur === fallback.fur) {
    fur = getCatStyle(catStyle).fur;
  }
  const look: PetLook = {
    fur,
    catStyle,
    pattern: isPetPattern(record.pattern) ? record.pattern : fallback.pattern,
    dogBreed: isDogBreed(record.dogBreed) ? record.dogBreed : fallback.dogBreed,
    coat: 2,
  };
  const zones = parseZones(record.zones);
  if (zones) look.zones = zones;
  const drawing = normalizePetDrawing(record.drawing);
  if (drawing) look.drawing = drawing;
  const face = normalizePetFace(record.face);
  if (face) look.face = face;
  const detail = normalizePetDetail(record.detail);
  if (detail) look.detail = detail;
  return look;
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
  const merged: PetLook = { ...current[kind], ...patch };
  // Zone patches merge onto the stored look so rapid swatch clicks do not clobber each other.
  if (patch.zones) {
    const zones: PetZones = { ...current[kind].zones };
    for (const { id } of PET_ZONES) {
      if (!(id in patch.zones)) continue;
      const color = patch.zones[id];
      if (color) zones[id] = color;
      else delete zones[id];
    }
    merged.zones = zones;
  }
  if (patch.drawing !== undefined && patch.drawing !== "" && !normalizePetDrawing(patch.drawing)) {
    merged.drawing = current[kind].drawing;
  }
  if (patch.drawing === "") delete merged.drawing;
  if (patch.face !== undefined && patch.face !== "" && !normalizePetFace(patch.face)) {
    merged.face = current[kind].face;
  }
  if (patch.face === "") delete merged.face;
  if (patch.detail !== undefined && patch.detail !== "" && !normalizePetDetail(patch.detail)) {
    merged.detail = current[kind].detail;
  }
  if (patch.detail === "") delete merged.detail;
  const nextLook = parseLook(kind, { ...merged, coat: 2 });
  const next: PetLooks = { ...current, [kind]: nextLook };
  window.localStorage.setItem(PET_APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<PetLooks>(PET_APPEARANCE_EVENT, { detail: next }));
}

export type SavedPetStyle = {
  id: string;
  label: string;
  look: PetLook;
};

type SavedPetStyles = Record<PetKind, SavedPetStyle[]>;

function emptyStyles(): SavedPetStyles {
  return { cat: [], dog: [], bunny: [] };
}

function styleLook(kind: PetKind, look: PetLook): PetLook {
  const parsed = parseLook(kind, {
    fur: look.fur,
    catStyle: look.catStyle,
    pattern: look.pattern,
    dogBreed: look.dogBreed,
    zones: look.zones,
    coat: 2,
  });
  return parsed;
}

export function readPetStyles(): SavedPetStyles {
  const styles = emptyStyles();
  if (typeof window === "undefined") return styles;
  try {
    const raw = window.localStorage.getItem(PET_STYLES_STORAGE_KEY);
    if (!raw) return styles;
    const parsed = JSON.parse(raw) as Partial<Record<PetKind, unknown>>;
    for (const kind of ["cat", "dog", "bunny"] as PetKind[]) {
      const list = parsed[kind];
      if (!Array.isArray(list)) continue;
      styles[kind] = list.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const record = item as Partial<SavedPetStyle>;
        const label = String(record.label ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
        if (!record.id || !label || !record.look) return [];
        return [{ id: String(record.id).slice(0, 40), label, look: styleLook(kind, record.look) }];
      });
    }
    return styles;
  } catch {
    return styles;
  }
}

export function petStylesSnapshot() {
  return JSON.stringify(readPetStyles());
}

export function defaultPetStylesSnapshot() {
  return JSON.stringify(emptyStyles());
}

function writePetStyles(styles: SavedPetStyles) {
  window.localStorage.setItem(PET_STYLES_STORAGE_KEY, JSON.stringify(styles));
  window.dispatchEvent(new CustomEvent(PET_STYLES_EVENT));
}

export function savePetStyle(kind: PetKind, label: string, look: PetLook) {
  if (typeof window === "undefined") return;
  const name = label.replace(/\s+/g, " ").trim().slice(0, 24);
  if (!name) return;
  const styles = readPetStyles();
  const id = `custom-${Date.now()}`;
  styles[kind] = [...styles[kind], { id, label: name, look: styleLook(kind, look) }].slice(-16);
  writePetStyles(styles);
}

export function resetPetLooks() {
  if (typeof window === "undefined") return;
  const next: PetLooks = {
    cat: defaultLook("cat"),
    dog: defaultLook("dog"),
    bunny: defaultLook("bunny"),
  };
  window.localStorage.setItem(PET_APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<PetLooks>(PET_APPEARANCE_EVENT, { detail: next }));
  writePetStyles(emptyStyles());
}

export function isPetKind(value: string | null | undefined): value is PetKind {
  return PET_OPTIONS.some((option) => option.id === value);
}

export function getPetOption(kind: PetKind) {
  return PET_OPTIONS.find((option) => option.id === kind) ?? PET_OPTIONS[0];
}

export function defaultPetNames(): PetNames {
  return {
    cat: getPetOption("cat").name,
    dog: getPetOption("dog").name,
    bunny: getPetOption("bunny").name,
  };
}

export function normalizePetName(value: string | null | undefined, fallback: string) {
  const name = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, PET_NAME_MAX);
  return name || fallback;
}

export function readPetNames(): PetNames {
  const defaults = defaultPetNames();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(PET_NAMES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<PetKind, unknown>>;
    return {
      cat: normalizePetName(typeof parsed.cat === "string" ? parsed.cat : "", defaults.cat),
      dog: normalizePetName(typeof parsed.dog === "string" ? parsed.dog : "", defaults.dog),
      bunny: normalizePetName(typeof parsed.bunny === "string" ? parsed.bunny : "", defaults.bunny),
    };
  } catch {
    return defaults;
  }
}

export function getPetName(kind: PetKind = readStoredPetKind()) {
  return readPetNames()[kind];
}

export function petNamesSnapshot() {
  return JSON.stringify(readPetNames());
}

export function defaultPetNamesSnapshot() {
  return JSON.stringify(defaultPetNames());
}

export function savePetName(kind: PetKind, value: string) {
  if (typeof window === "undefined") return;
  const current = readPetNames();
  const next: PetNames = {
    ...current,
    [kind]: normalizePetName(value, defaultPetNames()[kind]),
  };
  window.localStorage.setItem(PET_NAMES_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<PetNames>(PET_NAMES_EVENT, { detail: next }));
}

export function collectPaymentAlerts(
  items: { name?: string | null; due_date?: string | null; remaining_amount?: number | string | null }[],
  now = new Date(),
): PetPaymentAlert[] {
  return items
    .flatMap((item) => {
      if (Number(item.remaining_amount) <= 0) return [];
      const days = daysUntilDue(item.due_date, now);
      if (days == null || days > PET_DUE_SOON_DAYS) return [];
      const name = String(item.name ?? "").trim() || "una deuda";
      const dueDate = String(item.due_date ?? "").slice(0, 10);
      return [{ name, dueDate, days }];
    })
    .sort((a, b) => a.days - b.days || a.name.localeCompare(b.name, "es"))
    .slice(0, 6);
}

function whenDue(days: number) {
  if (days < -1) return `venció hace ${Math.abs(days)} días`;
  if (days === -1) return "venció ayer";
  if (days === 0) return "vence hoy";
  if (days === 1) return "vence mañana";
  return `vence en ${days} días`;
}

export function petPaymentAlertText(petName: string, alerts: PetPaymentAlert[]) {
  if (!alerts.length) return "";
  const first = alerts[0];
  if (alerts.length === 1) {
    return `${petName} te avisa: ${first.name} ${whenDue(first.days)}.`;
  }
  return `${petName} te avisa: hay ${alerts.length} pagos cerca. ${first.name} ${whenDue(first.days)}.`;
}

export function readStoredPetKind(): PetKind {
  if (typeof window === "undefined") return DEFAULT_PET_KIND;
  const stored = window.localStorage.getItem(PET_KIND_STORAGE_KEY);
  return isPetKind(stored) ? stored : DEFAULT_PET_KIND;
}

export function normalizeBowlName(value: string | null | undefined) {
  const name = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  let result = "";
  // Cut on whole graphemes so an emoji at the limit is not split in half.
  for (const { segment } of new Intl.Segmenter().segment(name)) {
    if (result.length + segment.length > BOWL_NAME_MAX) break;
    result += segment;
  }
  return result;
}

export function clampBowlScale(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_BOWL_LOOK.scale;
  return Math.min(BOWL_SCALE_MAX, Math.max(BOWL_SCALE_MIN, value));
}

export function normalizeBowlDrawing(value: unknown) {
  if (typeof value !== "string" || !value) return "";
  if (!value.startsWith("data:image/png;base64,")) return "";
  if (value.length > BOWL_DRAWING_MAX) return "";
  return value;
}

export function readBowlLook(): BowlLook {
  if (typeof window === "undefined") return { ...DEFAULT_BOWL_LOOK };
  try {
    const raw = window.localStorage.getItem(PET_BOWL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BOWL_LOOK };
    const parsed = JSON.parse(raw) as Partial<BowlLook>;
    return {
      color: normalizeHex(parsed.color, DEFAULT_BOWL_LOOK.color),
      letterColor: normalizeHex(parsed.letterColor, DEFAULT_BOWL_LOOK.letterColor),
      name: normalizeBowlName(parsed.name),
      drawing: normalizeBowlDrawing(parsed.drawing),
      scale: clampBowlScale(parsed.scale),
      model: isBowlModel(parsed.model) ? parsed.model : DEFAULT_BOWL_LOOK.model,
    };
  } catch {
    return { ...DEFAULT_BOWL_LOOK };
  }
}

export function bowlLookSnapshot() {
  return JSON.stringify(readBowlLook());
}

export function defaultBowlLookSnapshot() {
  return JSON.stringify(DEFAULT_BOWL_LOOK);
}

export function saveBowlLook(patch: Partial<BowlLook>) {
  if (typeof window === "undefined") return;
  const current = readBowlLook();
  const next: BowlLook = {
    color: normalizeHex(patch.color ?? current.color, DEFAULT_BOWL_LOOK.color),
    letterColor: normalizeHex(patch.letterColor ?? current.letterColor, DEFAULT_BOWL_LOOK.letterColor),
    name: normalizeBowlName(patch.name ?? current.name),
    drawing:
      patch.drawing === undefined
        ? current.drawing
        : patch.drawing === ""
          ? ""
          : normalizeBowlDrawing(patch.drawing) || current.drawing,
    scale: clampBowlScale(patch.scale ?? current.scale),
    model: isBowlModel(patch.model) ? patch.model : current.model,
  };
  window.localStorage.setItem(PET_BOWL_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<BowlLook>(PET_BOWL_EVENT, { detail: next }));
}

export function clampPetScale(value: number) {
  if (!Number.isFinite(value)) return 0.84;
  return Math.min(PET_SCALE_MAX, Math.max(PET_SCALE_MIN, value));
}

export function defaultPetScale() {
  if (typeof window === "undefined") return 0.84;
  return window.innerWidth < 640 ? 0.62 : 0.84;
}

export function readPetScale() {
  if (typeof window === "undefined") return 0.84;
  const stored = window.localStorage.getItem(PET_SCALE_STORAGE_KEY);
  if (stored == null || stored === "") return defaultPetScale();
  return clampPetScale(Number(stored));
}

export function petScaleSnapshot() {
  return String(readPetScale());
}

export function defaultPetScaleSnapshot() {
  return "0.84";
}

export function savePetScale(value: number) {
  if (typeof window === "undefined") return;
  const next = clampPetScale(value);
  window.localStorage.setItem(PET_SCALE_STORAGE_KEY, String(next));
  window.dispatchEvent(new CustomEvent<number>(PET_SCALE_EVENT, { detail: next }));
}

export function petFullness(paidThisMonth: number, unpaidThisMonth: number) {
  if (paidThisMonth <= 0) return 0;
  if (unpaidThisMonth <= 0) return 1;
  const total = paidThisMonth + unpaidThisMonth;
  return Math.min(0.62, paidThisMonth / Math.max(1, total));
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

export function buildPetStatus(
  lastPaidAt: string | null,
  paymentCount: number,
  today = new Date(),
  care: PetCareStats = {
    paidThisMonth: 0,
    unpaidThisMonth: 0,
    paymentsThisMonth: 0,
    carried: 0,
    dueSoon: false,
    alerts: [],
  },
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
    alerts: mood !== "dead" ? care.alerts : [],
    size: 1,
    fullness: petFullness(care.paidThisMonth, care.unpaidThisMonth),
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
    return `${petName} está panzón. Este mes ya se comió todas las deudas.`;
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
