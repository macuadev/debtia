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
        className="mt-1 flex h-11 w-full items-center justify-between gap-3 rounded-xl bg-[var(--panel)] px-3 text-left text-[var(--ink)] ring-1 ring-white/10 disabled:opacity-40"
      >
        <span className={`truncate ${selected ? "font-medium" : "text-[var(--muted)]"}`}>
          {selected?.label ?? placeholder}
        </span>
        <span className="text-xs text-[var(--muted)]">{open ? "Cerrar" : "Cambiar"}</span>
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-labelledby={label ? id : undefined}
          className="fixed z-[80] max-h-64 overflow-auto rounded-2xl bg-[var(--panel)] p-1.5 shadow-xl ring-1 ring-white/10"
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
                  className={`flex w-full rounded-xl px-3 py-2 text-left text-sm ${
                    active ? "bg-[var(--accent)] text-white" : "text-[var(--ink)] hover:bg-[var(--chip)]"
                  }`}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
