"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PetMascot } from "@/components/pet/PetMascot";
import {
  DEFAULT_PET_KIND,
  PET_CONGRATS_MS,
  PET_FEED_EVENT,
  PET_KIND_EVENT,
  PET_OPTIONS,
  PET_PREFS_EVENT,
  getPetOption,
  petStatusLabel,
  readPetPrefs,
  readStoredPetKind,
  savePetKind,
  savePetPrefs,
  type PetFeedDetail,
  type PetKind,
  type PetPrefs,
  type PetStatus,
} from "@/lib/pet";

const FALLBACK: PetStatus = {
  mood: "waiting",
  lastPaidAt: null,
  daysSinceFed: null,
  paymentCount: 0,
};

const PET_WIDTH = 112;
const PET_HEIGHT = 78;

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
  const [eating, setEating] = useState(false);
  const [congrats, setCongrats] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [food, setFood] = useState<FoodFlight | null>(null);
  const [pickerX, setPickerX] = useState(24);
  const [confettiOn, setConfettiOn] = useState(false);
  const pet = getPetOption(kind);
  const stageRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const posRef = useRef({ x: 24, dir: 1 as 1 | -1 });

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
      const max = Math.max(16, window.innerWidth - PET_WIDTH - 16);
      const next = posRef.current;
      if (!eating) {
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
      node.style.transform = `translate3d(${next.x}px, 0, 0)`;
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [eating, prefs.minimized, prefs.visible, status.mood]);

  useEffect(() => {
    function onFeed(event: Event) {
      const detail = (event as CustomEvent<PetFeedDetail>).detail ?? {};
      const debtName = detail.debtName?.trim();
      const current = getPetOption(readStoredPetKind());
      const rect = petRef.current?.getBoundingClientRect();
      const mouthX = rect
        ? facing === "right"
          ? rect.left + rect.width * 0.82
          : rect.left + rect.width * 0.18
        : window.innerWidth - 80;
      const mouthY = rect ? rect.top + rect.height * 0.48 : window.innerHeight - 70;
      const startX = facing === "right" ? mouthX + 90 : mouthX - 90;
      const startY = mouthY + 36;

      setFood({ startX, startY, endX: mouthX, endY: mouthY });
      setEating(true);
      setConfettiOn(true);
      setCongrats(
        debtName
          ? `¡Felicitaciones! ${current.name} se comió la deuda de ${debtName}.`
          : `¡Felicitaciones! ${current.name} se comió una deuda.`,
      );
      setStatus((prev) => ({
        ...prev,
        mood: "fed",
        daysSinceFed: 0,
        lastPaidAt: new Date().toISOString().slice(0, 10),
        paymentCount: prev.paymentCount + 1,
      }));
      window.setTimeout(() => setFood(null), 1100);
      window.setTimeout(() => setEating(false), 1600);
      window.setTimeout(() => setConfettiOn(false), 4200);
      window.setTimeout(() => setCongrats(null), PET_CONGRATS_MS);
      fetch("/api/pet")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: PetStatus | null) => {
          if (data) setStatus(data);
        })
        .catch(() => undefined);
    }

    window.addEventListener(PET_FEED_EVENT, onFeed);
    return () => window.removeEventListener(PET_FEED_EVENT, onFeed);
  }, [facing]);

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

  return (
    <>
      {children}
      <style>{`
        @keyframes pet-idle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes pet-walk {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pet-eat {
          0%, 100% { transform: translateY(0) scale(1); }
          40% { transform: translateY(-3px) scale(1.04); }
        }
        @keyframes pet-step {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes pet-tail {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(12deg); }
        }
        @keyframes pet-blink {
          0%, 92%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.1); }
        }
        @keyframes pet-food {
          0% { transform: translate(-50%, -50%) scale(1) rotate(-12deg); opacity: 0; }
          12% { opacity: 1; }
          100% { transform: translate(-50%, -50%) scale(0.35) rotate(8deg); opacity: 0.15; }
        }
        .pet-idle { animation: pet-idle 2.2s ease-in-out infinite; }
        .pet-walk { animation: pet-walk 0.46s ease-in-out infinite; }
        .pet-eat { animation: pet-eat 0.45s ease-in-out 3; }
        .pet-walk .pet-legs rect:nth-child(odd) { animation: pet-step 0.46s ease-in-out infinite; }
        .pet-walk .pet-legs rect:nth-child(even) { animation: pet-step 0.46s ease-in-out infinite reverse; }
        .pet-tail { transform-origin: 42px 72px; animation: pet-tail 1.4s ease-in-out infinite; }
        .pet-blink { transform-origin: center; animation: pet-blink 4.2s ease-in-out infinite; }
        .pet-food { animation: pet-food 1.05s ease-in forwards; }
        @media (prefers-reduced-motion: reduce) {
          .pet-idle, .pet-walk, .pet-eat, .pet-tail, .pet-blink, .pet-food,
          .pet-walk .pet-legs rect { animation: none; }
        }
      `}</style>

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
          className="pet-food pointer-events-none fixed z-40 text-2xl"
          style={{
            left: food.startX,
            top: food.startY,
            // The keyframes keep the bill centered; travel is applied by transitioning to the mouth.
            animation: "none",
            transition: "left 1s ease-in, top 1s ease-in, transform 1s ease-in, opacity 1s ease-in",
          }}
          ref={(node) => {
            if (!node) return;
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(() => {
                node.style.left = `${food.endX}px`;
                node.style.top = `${food.endY}px`;
                node.style.transform = "translate(-50%, -50%) scale(0.35)";
                node.style.opacity = "0.15";
              });
            });
          }}
          aria-hidden
        >
          🧾
        </span>
      ) : null}

      {prefs.visible && prefs.minimized ? (
        <button
          type="button"
          className="fixed bottom-3 right-3 z-30 rounded-full bg-[var(--panel)]/90 px-3 py-2 text-sm text-[var(--ink)] shadow-lg ring-1 ring-white/10"
          onClick={() => savePetPrefs({ minimized: false })}
        >
          Mostrar {pet.name}
        </button>
      ) : null}

      {prefs.visible && !prefs.minimized ? (
        <div ref={stageRef} className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28">
          <button
            ref={petRef}
            type="button"
            className="pointer-events-auto absolute bottom-1 left-0 border-0 bg-transparent p-0"
            style={{ width: PET_WIDTH, height: PET_HEIGHT }}
            aria-label={`${pet.name}. ${petStatusLabel(status, pet.name)} Tocá para elegir mascota.`}
            onClick={() => {
              setPickerX(posRef.current.x);
              setPickerOpen((open) => !open);
            }}
          >
            <PetMascot
              kind={kind}
              mood={status.mood}
              eating={eating}
              walking={!eating && status.mood !== "dead"}
              facing={facing}
            />
          </button>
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
