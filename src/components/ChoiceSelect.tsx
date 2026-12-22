"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ChoiceOption<T extends string | number> = {
  value: T;
  label: string;
};

export function ChoiceSelect<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder = "Elegir",
  disabled = false,
}: {
  label?: string;
  value: T | "";
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState({ top: 0, left: 0, width: 0 });
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setMenu({ top: rect.bottom + 8, left: rect.left, width: rect.width });
    }
    place();
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative block text-sm text-[var(--muted)]">
      {label ? <span id={id}>{label}</span> : null}
      <button
        ref={buttonRef}
        type="button"
        aria-labelledby={label ? id : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="mt-1 flex h-11 w-full items-center justify-between gap-3 rounded-lg border border-[#3d5248] bg-[#1a2823] px-3 text-left text-sm text-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] outline-none transition focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40 disabled:opacity-40"
      >
        <span className={`truncate ${selected ? "" : "text-[var(--muted)]"}`}>
          {selected?.label ?? placeholder}
        </span>
        <Chevron open={open} />
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-labelledby={label ? id : undefined}
          className="fixed z-[80] max-h-64 overflow-auto rounded-lg border border-[#3d5248] bg-[#15201c] py-1 shadow-[0_12px_30px_rgba(0,0,0,0.35)]"
          style={{ top: menu.top, left: menu.left, width: menu.width }}
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={String(option.value)}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                    active ? "bg-[var(--accent)] text-white" : "text-[var(--ink)] hover:bg-[#24352e]"
                  }`}
                >
                  <span>{option.label}</span>
                  {active ? <span aria-hidden="true">✓</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 text-[#9bb0a6] transition ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
