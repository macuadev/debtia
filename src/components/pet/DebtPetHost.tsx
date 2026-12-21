"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { navHiddenSnapshot, subscribeNav } from "@/components/AppNav";
import { FoodIcon } from "@/components/pet/FoodIcon";
import { PET_BOWL_WIDTH, PetBowl } from "@/components/pet/PetBowl";
import { PetMascot } from "@/components/pet/PetMascot";
import {
  DEFAULT_PET_KIND,
  PET_APPEARANCE_EVENT,
  PET_BOWL_EVENT,
  PET_CONGRATS_MS,
  PET_EAT_MS,
  PET_FEED_EVENT,
  PET_KIND_EVENT,
  PET_NAMES_EVENT,
  PET_OPTIONS,
  PET_PREFS_EVENT,
  PET_SCALE_EVENT,
  bowlLookSnapshot,
  defaultBowlLookSnapshot,
  defaultPetLooksSnapshot,
  defaultPetNamesSnapshot,
  defaultPetScaleSnapshot,
  getPetName,
  petLooksSnapshot,
  petNamesSnapshot,
  petScaleSnapshot,
  petPaymentAlertText,
  petStatusLabel,
  readPetLook,
  readPetPrefs,
  readStoredPetKind,
  savePetKind,
  savePetPrefs,
  type BowlLook,
  type PetFeedDetail,
  type PetKind,
  type PetLook,
  type PetNames,
  type PetPrefs,
  type PetStatus,
} from "@/lib/pet";

const FALLBACK: PetStatus = {
  mood: "waiting",
  lastPaidAt: null,
  daysSinceFed: null,
  paymentCount: 0,
  paidThisMonth: 0,
  unpaidThisMonth: 0,
  happy: false,
  begging: true,
  dueSoon: false,
  alerts: [],
  size: 1,
  fullness: 0,
  carried: 0,
};

const PET_WIDTH = 328;
const PET_HEIGHT = 252;
const CAT_WIDTH = 328;
const CAT_HEIGHT = 252;

function subscribePetKind(onStoreChange: () => void) {
  window.addEventListener(PET_KIND_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_KIND_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribePrefs(onStoreChange: () => void) {
  window.addEventListener(PET_PREFS_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_PREFS_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function prefsSnapshot() {
  const prefs = readPetPrefs();
  return `${prefs.visible ? 1 : 0}:${prefs.minimized ? 1 : 0}`;
}

function parsePrefs(key: string): PetPrefs {
  const [visible, minimized] = key.split(":");
  return { visible: visible !== "0", minimized: minimized === "1" };
}

function subscribeLooks(onStoreChange: () => void) {
  window.addEventListener(PET_APPEARANCE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_APPEARANCE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeNames(onStoreChange: () => void) {
  window.addEventListener(PET_NAMES_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_NAMES_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeBowl(onStoreChange: () => void) {
  window.addEventListener(PET_BOWL_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(PET_BOWL_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeScale(onStoreChange: () => void) {
  window.addEventListener(PET_SCALE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("resize", onStoreChange);
  return () => {
    window.removeEventListener(PET_SCALE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("resize", onStoreChange);
  };
}

async function announceFromPet(title: string, body: string, tag: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  let permission = Notification.permission;
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission();
    } catch {
      return;
    }
  }
  if (permission !== "granted") return;
  try {
    new Notification(title, { body, tag });
  } catch {
    // Algunos navegadores solo muestran notificaciones desde el service worker.
  }
}

type FoodFlight = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

export function DebtPetHost({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<PetStatus>(FALLBACK);
  const kind = useSyncExternalStore(subscribePetKind, readStoredPetKind, () => DEFAULT_PET_KIND);
  const prefs = parsePrefs(useSyncExternalStore(subscribePrefs, prefsSnapshot, () => "1:0"));
  const looksKey = useSyncExternalStore(subscribeLooks, petLooksSnapshot, defaultPetLooksSnapshot);
  const look = (JSON.parse(looksKey) as Record<PetKind, PetLook>)[kind] ?? readPetLook(kind);
  const namesKey = useSyncExternalStore(subscribeNames, petNamesSnapshot, defaultPetNamesSnapshot);
  const petName = (JSON.parse(namesKey) as PetNames)[kind] ?? getPetName(kind);
  const bowlLook = JSON.parse(
    useSyncExternalStore(subscribeBowl, bowlLookSnapshot, defaultBowlLookSnapshot),
  ) as BowlLook;
  const displayScale = Number(useSyncExternalStore(subscribeScale, petScaleSnapshot, defaultPetScaleSnapshot)) || 0.84;
  const bodyBoost = 1 + (status.fullness ?? 0) * 0.22;
  const petWidth = (kind === "cat" ? CAT_WIDTH : PET_WIDTH) * displayScale * bodyBoost;
  const petHeight = (kind === "cat" ? CAT_HEIGHT : PET_HEIGHT) * displayScale * bodyBoost;
  const navHidden = useSyncExternalStore(subscribeNav, navHiddenSnapshot, () => false);
  const pathname = usePathname();
  const onSettings = pathname === "/ajustes";
  // Settings already shows the mascot and bowl editors; the floating pet would steal pointer hits.
  const showBubbles = !onSettings;
  const showFloatingPet = !onSettings;
  const petBottom = navHidden ? "bottom-0" : "bottom-[4.75rem]";
  const [eating, setEating] = useState(false);
  const [feeding, setFeeding] = useState(false);
  const [sitting, setSitting] = useState(false);
  const [lying, setLying] = useState(false);
  const [grooming, setGrooming] = useState<"lick" | "scratch" | null>(null);
  const [petting, setPetting] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; dx: number }[]>([]);
  const [congrats, setCongrats] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [food, setFood] = useState<FoodFlight | null>(null);
  const [pickerX, setPickerX] = useState(24);
  const [confettiOn, setConfettiOn] = useState(false);
  const strokeRef = useRef({
    active: false,
    moved: false,
    long: false,
    x: 0,
    y: 0,
    timer: 0,
    onMove: null as ((event: PointerEvent) => void) | null,
  });
  const bowlSide = "right" as const;
  const [nearBowl, setNearBowl] = useState(false);
  const [wantsPets, setWantsPets] = useState(false);
  const [askingFood, setAskingFood] = useState(false);
  const grabbing =
    (status.begging || status.mood === "hungry") &&
    nearBowl &&
    !eating &&
    !sitting &&
    !lying &&
    !petting &&
    status.mood !== "dead";
  const [notice, setNotice] = useState<string | null>(null);
  const [dueBanner, setDueBanner] = useState(false);
  const dueNotice =
    status.mood !== "dead" && status.alerts?.length ? petPaymentAlertText(petName, status.alerts) : null;
  const stageRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const bowlRef = useRef<HTMLDivElement>(null);
  const foodRef = useRef<HTMLSpanElement>(null);
  const nearBowlRef = useRef(false);
  const feedTimers = useRef<number[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const posRef = useRef({ x: 24, dir: 1 as 1 | -1 });
  const askRef = useRef<HTMLDivElement>(null);
  const petAskRef = useRef<HTMLDivElement>(null);
  const dueAskRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/pet")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PetStatus | null) => {
        if (!cancelled && data) setStatus(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!status.begging || status.mood === "dead") {
      setNotice(null);
      return;
    }
    const key = `debtia.petRemind.${new Date().toISOString().slice(0, 10)}`;
    if (window.localStorage.getItem(key) === "1") return;
    const text = `${petName} tiene hambre. Pagá una deuda para alimentarlo.`;
    setNotice(text);
    window.localStorage.setItem(key, "1");
    void announceFromPet(petName, text, "debtia-pet-hungry");
    const hide = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(hide);
  }, [kind, petName, status.begging, status.mood]);

  useEffect(() => {
    if (!dueNotice) return;
    const key = `debtia.petDue.${new Date().toISOString().slice(0, 10)}`;
    if (window.localStorage.getItem(key) === "1") return;
    window.localStorage.setItem(key, "1");
    setDueBanner(true);
    void announceFromPet(petName, dueNotice, "debtia-pet-due");
    const hide = window.setTimeout(() => setDueBanner(false), 10000);
    return () => window.clearTimeout(hide);
  }, [dueNotice, petName]);

  useEffect(() => {
    const node = petRef.current;
    if (!node || !prefs.visible || prefs.minimized || status.mood === "dead") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      node.style.transform = "translate3d(24px, 0, 0)";
      return;
    }

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(40, now - last);
      last = now;
      const max = Math.max(16, window.innerWidth - petWidth - 16);
      const next = posRef.current;
      const bowlX = bowlSide === "right" ? window.innerWidth - 72 : 16;
      const eatMax = Math.max(16, window.innerWidth - petWidth + 28);
      const eatTarget = Math.min(eatMax, bowlSide === "right" ? bowlX - petWidth * 0.7 : bowlX + 8);
      const mouthX = next.x + (next.dir === 1 ? petWidth * 0.72 : petWidth * 0.18);
      const closeToBowl = feeding ? Math.abs(next.x - eatTarget) < 10 : Math.abs(mouthX - (bowlX + 24)) < 36;
      nearBowlRef.current = closeToBowl;
      setNearBowl((current) => (current === closeToBowl ? current : closeToBowl));
      const hungry = feeding || status.mood === "hungry" || status.begging;
      const resting = sitting || lying || Boolean(grooming);
      if (!askingFood && !eating && !petting && !wantsPets && (feeding || !resting) && !(hungry && closeToBowl && feeding)) {
        if (feeding) {
          const delta = eatTarget - next.x;
          if (Math.abs(delta) > 2) {
            next.dir = delta > 0 ? 1 : -1;
            next.x += next.dir * 1.15 * dt;
            setFacing(next.dir === 1 ? "right" : "left");
          }
        } else {
          next.x += next.dir * 0.045 * dt;
          if (next.x >= max) {
            next.x = max;
            next.dir = -1;
            setFacing("left");
          } else if (next.x <= 16) {
            next.x = 16;
            next.dir = 1;
            setFacing("right");
          }
        }
      }
      node.style.transform = `translate3d(${next.x}px, 0, 0)`;
      if (askRef.current) askRef.current.style.transform = `translate3d(${next.x}px, 0, 0)`;
      if (petAskRef.current) petAskRef.current.style.transform = `translate3d(${next.x}px, 0, 0)`;
      if (dueAskRef.current) dueAskRef.current.style.transform = `translate3d(${next.x}px, 0, 0)`;
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [askingFood, displayScale, eating, feeding, grooming, kind, lying, petWidth, petting, prefs.minimized, prefs.visible, sitting, status.begging, status.mood, wantsPets]);

  useEffect(() => {
    if (
      !prefs.visible ||
      prefs.minimized ||
      status.mood === "dead" ||
      status.begging ||
      status.mood === "hungry" ||
      feeding ||
      eating
    ) {
      setWantsPets(false);
      return;
    }
    let asking = false;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        asking = !asking;
        setWantsPets(asking && !petting && !askingFood);
        schedule();
      }, asking ? 4200 : 9000);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [askingFood, eating, feeding, petting, prefs.minimized, prefs.visible, status.begging, status.mood]);

  useEffect(() => {
    const hungry = status.begging || status.mood === "hungry";
    if (!prefs.visible || prefs.minimized || status.mood === "dead" || eating || feeding || petting) {
      setAskingFood(false);
      setSitting(false);
      setLying(false);
      setGrooming(null);
      return;
    }
    if (!hungry) {
      setAskingFood(false);
      return;
    }
    let phase: "walk" | "rest" | "ask" = "walk";
    let timer = 0;
    setAskingFood(false);
    setSitting(false);
    setLying(false);
    const schedule = () => {
      const wait = phase === "walk" ? 4800 : phase === "rest" ? 5200 : 4400;
      timer = window.setTimeout(() => {
        if (petting) {
          schedule();
          return;
        }
        if (phase === "walk") {
          phase = "rest";
          const lie = Math.random() < 0.5;
          setAskingFood(false);
          setSitting(!lie);
          setLying(lie);
          setGrooming(null);
          setWantsPets(false);
        } else if (phase === "rest") {
          phase = "ask";
          setSitting(false);
          setLying(false);
          setGrooming(null);
          setWantsPets(false);
          setAskingFood(true);
        } else {
          phase = "walk";
          setAskingFood(false);
          setSitting(false);
          setLying(false);
          setGrooming(null);
        }
        schedule();
      }, wait);
    };
    schedule();
    return () => {
      window.clearTimeout(timer);
      setAskingFood(false);
    };
  }, [eating, feeding, petting, prefs.minimized, prefs.visible, status.begging, status.mood]);

  useEffect(() => {
    const hungry = status.begging || status.mood === "hungry";
    if (hungry) return;
    if (!prefs.visible || prefs.minimized || status.mood === "dead" || eating || feeding || askingFood) {
      setSitting(false);
      setLying(false);
      setGrooming(null);
      return;
    }
    let rest: "walk" | "sit" | "lie" = "walk";
    let timer = 0;
    const apply = (next: typeof rest) => {
      rest = next;
      setSitting(next === "sit");
      setLying(next === "lie");
      if (next === "walk") setGrooming(null);
    };
    const schedule = () => {
      const wait = rest === "walk" ? 6400 : rest === "sit" ? 5200 : 5600;
      timer = window.setTimeout(() => {
        if (!petting && !wantsPets && !askingFood) {
          if (rest === "walk") apply(Math.random() < 0.55 ? "sit" : "lie");
          else apply("walk");
        }
        schedule();
      }, wait);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [askingFood, eating, feeding, petting, prefs.minimized, prefs.visible, status.begging, status.mood, wantsPets]);

  useEffect(() => {
    if (!prefs.visible || prefs.minimized || status.mood === "dead" || eating || feeding || petting || wantsPets || askingFood) {
      setGrooming(null);
      return;
    }
    if (!sitting) {
      setGrooming(null);
      return;
    }
    let timer = 0;
    let active = false;
    const schedule = () => {
      timer = window.setTimeout(() => {
        active = !active;
        setGrooming(active ? (Math.random() < 0.5 ? "lick" : "scratch") : null);
        schedule();
      }, active ? 2800 : 3400);
    };
    schedule();
    return () => {
      window.clearTimeout(timer);
      setGrooming(null);
    };
  }, [askingFood, eating, feeding, lying, petting, prefs.minimized, prefs.visible, sitting, status.mood, wantsPets]);

  useEffect(() => {
    function onFeed(event: Event) {
      const detail = (event as CustomEvent<PetFeedDetail>).detail ?? {};
      const debtName = detail.debtName?.trim();
      const currentName = getPetName(readStoredPetKind());
      const bowl = bowlRef.current?.getBoundingClientRect();
      const endX = bowl ? bowl.left + bowl.width / 2 : window.innerWidth - 40;
      const endY = bowl ? bowl.top + bowl.height * 0.42 : window.innerHeight - 96;
      const startX = detail.originX ?? endX;
      const startY = detail.originY ?? Math.max(72, endY - 220);
      const canAnimate = Boolean(petRef.current) && readPetPrefs().visible && !readPetPrefs().minimized;

      for (const timer of feedTimers.current) window.clearTimeout(timer);
      feedTimers.current = [];
      setSitting(false);
      setLying(false);
      setGrooming(null);
      setPetting(false);
      setAskingFood(false);
      setFeeding(true);
      setEating(false);
      if (canAnimate) setFood({ startX, startY, endX, endY });
      setConfettiOn(true);
      setCongrats(
        debtName
          ? `¡Felicitaciones! ${currentName} se comió la deuda de ${debtName}.`
          : `¡Felicitaciones! ${currentName} se comió una deuda.`,
      );
      setStatus((prev) => ({
        ...prev,
        mood: "fed",
        daysSinceFed: 0,
        begging: false,
        happy: false,
        lastPaidAt: new Date().toISOString().slice(0, 10),
        paymentCount: prev.paymentCount + 1,
      }));
      const started = Date.now();
      const beginMeal = () => {
        const waited = Date.now() - started;
        const foodLanded = !canAnimate || waited >= 1050;
        const arrived = !canAnimate || nearBowlRef.current || waited >= 7000;
        if (!foodLanded || !arrived) {
          feedTimers.current.push(window.setTimeout(beginMeal, 40));
          return;
        }
        if (canAnimate && !nearBowlRef.current) {
          const bowlX = bowlSide === "right" ? window.innerWidth - 72 : 16;
          const eatMax = Math.max(16, window.innerWidth - petWidth + 28);
          posRef.current.x = Math.min(eatMax, bowlSide === "right" ? bowlX - petWidth * 0.7 : bowlX + 8);
          posRef.current.dir = bowlSide === "right" ? 1 : -1;
          nearBowlRef.current = true;
          setNearBowl(true);
          setFacing("right");
        }
        setFood(null);
        setEating(true);
        feedTimers.current.push(
          window.setTimeout(() => {
            setEating(false);
            setFeeding(false);
          }, PET_EAT_MS),
        );
      };
      feedTimers.current.push(window.setTimeout(beginMeal, canAnimate ? 1050 : 0));
      feedTimers.current.push(window.setTimeout(() => setConfettiOn(false), 4200));
      feedTimers.current.push(window.setTimeout(() => setCongrats(null), PET_CONGRATS_MS));
      feedTimers.current.push(
        window.setTimeout(() => {
          fetch("/api/pet")
            .then((res) => (res.ok ? res.json() : null))
            .then((data: PetStatus | null) => {
              if (data) setStatus(data);
            })
            .catch(() => undefined);
        }, canAnimate ? 1050 + PET_EAT_MS + 400 : 200),
      );
    }

    window.addEventListener(PET_FEED_EVENT, onFeed);
    return () => window.removeEventListener(PET_FEED_EVENT, onFeed);
  }, []);

  useEffect(() => {
    if (!food) return;
    const node = foodRef.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      node.style.left = `${food.endX}px`;
      node.style.top = `${food.endY}px`;
      return;
    }
    let frame = 0;
    const started = performance.now();
    const duration = 1000;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const ease = t * t * (3 - 2 * t);
      const x = food.startX + (food.endX - food.startX) * ease;
      const arc = Math.sin(Math.PI * t) * Math.min(150, 48 + Math.abs(food.endY - food.startY) * 0.22);
      const y = food.startY + (food.endY - food.startY) * ease - arc;
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.style.transform = `translate(-50%, -50%) scale(${1 - t * 0.4}) rotate(${t * 28}deg)`;
      node.style.opacity = `${1 - t * 0.15}`;
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [food]);

  useEffect(() => {
    if (!confettiOn) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const colors = ["#5dcc9a", "#f0c36a", "#e07a6a", "#7eb6ff", "#f4efe8", "#d9843d"];
    const particles = Array.from({ length: 160 }, (_, index) => {
      const fromLeft = index % 2 === 0;
      return {
        x: fromLeft ? 8 : canvas.width - 8,
        y: canvas.height - 8,
        vx: (fromLeft ? 1 : -1) * (2.2 + Math.random() * 5.5),
        vy: -(7 + Math.random() * 9),
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: colors[index % colors.length],
      };
    });

    let frame = 0;
    const started = performance.now();
    const draw = (now: number) => {
      const elapsed = now - started;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const particle of particles) {
        particle.vy += 0.16;
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rot += particle.vr;
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rot);
        ctx.fillStyle = particle.color;
        ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.55);
        ctx.restore();
      }
      if (elapsed < 4000) frame = window.requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    frame = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [confettiOn]);

  function choosePet(next: PetKind) {
    savePetKind(next);
    setPickerOpen(false);
  }

  const pleading = askingFood && !feeding && !eating && !petting && status.mood !== "dead";
  const bubbleBottom = navHidden ? 92 : 168;
  const dueBottom = bubbleBottom + (status.begging ? 76 : 0);
  const petAskBottom = dueNotice ? dueBottom + 76 : bubbleBottom + (status.begging ? 76 : 0);

  return (
    <>
      {children}

      {showFloatingPet && (notice || (dueBanner && dueNotice)) ? (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4" role="status">
          <p className="rounded-2xl bg-[var(--panel)]/95 px-4 py-3 text-center text-sm text-[var(--warn)] shadow-2xl ring-1 ring-white/10">
            {dueBanner && dueNotice ? dueNotice : notice}
          </p>
        </div>
      ) : null}

      {showBubbles && status.begging && prefs.visible && !prefs.minimized ? (
        <div
          ref={askRef}
          className="pointer-events-none fixed z-30 max-w-[12rem] rounded-2xl bg-[var(--panel)]/95 px-3 py-2 text-xs text-[var(--ink)] shadow-lg ring-1 ring-white/10"
          style={{ left: 8, bottom: bubbleBottom }}
          role="status"
        >
          Tengo hambre. Pagá una deuda.
        </div>
      ) : null}

      {showBubbles && dueNotice && prefs.visible && !prefs.minimized && status.mood !== "dead" ? (
        <div
          ref={dueAskRef}
          className="pointer-events-none fixed z-30 max-w-[14rem] rounded-2xl bg-[var(--panel)]/95 px-3 py-2 text-xs text-[var(--ink)] shadow-lg ring-1 ring-white/10"
          style={{
            left: 8,
            bottom: dueBottom,
          }}
          role="status"
        >
          {dueNotice}
        </div>
      ) : null}

      {showBubbles && wantsPets && !petting && prefs.visible && !prefs.minimized && status.mood !== "dead" ? (
        <div
          ref={petAskRef}
          className="pointer-events-none fixed z-30 max-w-[12rem] rounded-2xl bg-[var(--panel)]/95 px-3 py-2 text-xs text-[var(--ink)] shadow-lg ring-1 ring-white/10"
          style={{
            left: 8,
            bottom: petAskBottom,
          }}
          role="status"
        >
          Acariciame.
        </div>
      ) : null}

      {congrats ? (
        <div
          className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4"
          role="status"
          aria-live="polite"
        >
          <p className="rounded-2xl bg-[var(--panel)]/95 px-4 py-3 text-center text-sm font-medium text-[var(--ok)] shadow-2xl ring-1 ring-white/10">
            {congrats}
          </p>
        </div>
      ) : null}

      {confettiOn ? (
        <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-40" aria-hidden />
      ) : null}

      {food ? (
        <span
          ref={foodRef}
          className="pet-food pointer-events-none fixed z-40"
          style={{
            left: food.startX,
            top: food.startY,
            animation: "none",
            transform: "translate(-50%, -50%)",
          }}
          aria-hidden
        >
          <FoodIcon className="h-7 w-8 drop-shadow" />
        </span>
      ) : null}

      {showFloatingPet && prefs.visible && prefs.minimized ? (
        <button
          type="button"
          className={`fixed right-3 z-30 rounded-full bg-[var(--panel)]/90 px-3 py-2 text-sm text-[var(--ink)] shadow-lg ring-1 ring-white/10 ${navHidden ? "bottom-3" : "bottom-[5.25rem]"}`}
          onClick={() => savePetPrefs({ minimized: false })}
        >
          Mostrar {petName}
        </button>
      ) : null}

      {showFloatingPet && prefs.visible && !prefs.minimized ? (
        <div ref={stageRef} className={`pointer-events-none fixed inset-x-0 z-30 h-72 ${petBottom}`}>
          <button
            ref={petRef}
            type="button"
            className="pointer-events-auto absolute bottom-1 left-0 border-0 bg-transparent p-0"
            style={{
              width: petWidth,
              height: pleading ? petHeight + 28 : petHeight,
              transformOrigin: "bottom center",
            }}
            aria-label={`${petName}. ${petStatusLabel(status, petName)} Un toque la acaricia. Arrastrá para girarla. Mantené presionado para minimizar o cambiar de mascota.`}
            onPointerDown={(event) => {
              window.clearTimeout(strokeRef.current.timer);
              if (strokeRef.current.onMove) window.removeEventListener("pointermove", strokeRef.current.onMove);
              const startX = event.clientX;
              const startY = event.clientY;
              const onMove = (moveEvent: PointerEvent) => {
                if (!strokeRef.current.active) return;
                const dx = Math.abs(moveEvent.clientX - startX);
                const dy = Math.abs(moveEvent.clientY - startY);
                if (dx < 6 && dy < 6) return;
                window.clearTimeout(strokeRef.current.timer);
                if (strokeRef.current.long) {
                  strokeRef.current.long = false;
                  setPickerOpen(false);
                }
                if (dx >= 12 || dy >= 12) strokeRef.current.moved = true;
              };
              window.addEventListener("pointermove", onMove);
              const timer = window.setTimeout(() => {
                if (!strokeRef.current.active || strokeRef.current.moved) return;
                strokeRef.current.long = true;
                setPickerX(posRef.current.x);
                setPickerOpen(true);
              }, 520);
              strokeRef.current = { active: true, moved: false, long: false, x: startX, y: startY, timer, onMove };
            }}
            onPointerMove={(event) => {
              if (!strokeRef.current.active) return;
              const dx = Math.abs(event.clientX - strokeRef.current.x);
              const dy = Math.abs(event.clientY - strokeRef.current.y);
              if (dx < 6 && dy < 6) return;
              window.clearTimeout(strokeRef.current.timer);
              if (strokeRef.current.long) {
                strokeRef.current.long = false;
                setPickerOpen(false);
              }
              if (dx >= 12 || dy >= 12) strokeRef.current.moved = true;
            }}
            onPointerUp={() => {
              const press = strokeRef.current;
              window.clearTimeout(press.timer);
              if (press.onMove) window.removeEventListener("pointermove", press.onMove);
              press.onMove = null;
              press.active = false;
              if (press.long || press.moved || status.mood === "dead") {
                if (press.moved) setPickerOpen(false);
                return;
              }
              setSitting(false);
              setLying(false);
              setGrooming(null);
              setPetting(true);
              setWantsPets(false);
              setPickerOpen(false);
              const id = Date.now();
              setHearts((current) => [...current.slice(-4), { id, dx: (current.length % 3) * 10 - 8 }]);
              window.setTimeout(() => {
                setHearts((current) => current.filter((heart) => heart.id !== id));
              }, 1400);
              window.setTimeout(() => setPetting(false), 2200);
            }}
            onPointerCancel={() => {
              window.clearTimeout(strokeRef.current.timer);
              if (strokeRef.current.onMove) window.removeEventListener("pointermove", strokeRef.current.onMove);
              strokeRef.current.onMove = null;
              strokeRef.current.active = false;
            }}
            onClick={(event) => {
              event.preventDefault();
            }}
          >
            <PetMascot
              kind={kind}
              mood={status.mood}
              look={look}
              eating={eating}
              feeding={feeding}
              sitting={sitting && !grabbing && !lying && !pleading && !feeding && !eating}
              lying={lying && !grabbing && !pleading && !feeding && !eating}
              petting={petting && !feeding && !eating}
              grabbing={grabbing && !feeding && !eating}
              happy={status.happy && !feeding && !eating}
              pleading={pleading}
              cute={wantsPets && !petting && !pleading && !feeding && !eating}
              grooming={feeding || eating ? null : grooming}
              walking={
                !eating &&
                !petting &&
                !grabbing &&
                (!wantsPets || feeding) &&
                !pleading &&
                !grooming &&
                status.mood !== "dead" &&
                (feeding || (!sitting && !lying))
              }
              facing={feeding || eating ? "right" : pleading || wantsPets || petting ? "user" : facing}
              fullness={status.fullness ?? 0}
              bowlLook={bowlLook}
            />
          </button>
          {(status.mood !== "dead" || feeding) && !pleading ? (
            <div
              ref={bowlRef}
              className="pointer-events-none absolute bottom-1"
              // Keeps the bowl centered on the same spot at every size, where the pet goes to eat.
              style={{ [bowlSide]: 16 + (PET_BOWL_WIDTH * (1 - bowlLook.scale)) / 2 }}
              aria-hidden
            >
              <PetBowl filled={status.mood !== "hungry" || feeding || eating} look={bowlLook} />
            </div>
          ) : null}
          {hearts.map((heart) => (
            <span
              key={heart.id}
              className="pet-heart pointer-events-none absolute bottom-16 text-lg"
              style={{ left: posRef.current.x + 48 + heart.dx }}
              aria-hidden
            >
              ♥
            </span>
          ))}
          {pickerOpen ? (
            <div
              className="pointer-events-auto absolute bottom-[5.2rem] flex gap-1 rounded-full bg-[var(--panel)]/95 px-2 py-1 shadow-lg ring-1 ring-white/10"
              style={{ left: Math.max(8, pickerX) }}
              role="group"
              aria-label="Elegir mascota"
            >
              {PET_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={option.id === kind}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => choosePet(option.id)}
                  className={`rounded-full px-2 py-1 text-base ${
                    option.id === kind ? "bg-[var(--accent)]" : "bg-[var(--chip)]"
                  }`}
                >
                  <span aria-hidden>{option.emoji}</span>
                </button>
              ))}
              <button
                type="button"
                className="rounded-full bg-[var(--chip)] px-2 py-1 text-xs text-[var(--ink)]"
                onClick={() => {
                  savePetPrefs({ minimized: true });
                  setPickerOpen(false);
                }}
              >
                Minimizar
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
