"use client";

export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-3 text-left text-sm text-[var(--ink)] disabled:opacity-40"
    >
      <span className={`ui-switch ${checked ? "is-on" : ""}`} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
