export function FoodIcon({ className = "h-4 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 22" className={className} aria-hidden>
      <ellipse cx="14" cy="12" rx="11" ry="8" fill="#c4844c" />
      <ellipse cx="10" cy="10" rx="3.1" ry="2.1" fill="#8a5a32" />
      <ellipse cx="17.5" cy="13" rx="3.3" ry="2.1" fill="#6f4528" />
      <ellipse cx="14" cy="14.5" rx="2.4" ry="1.6" fill="#a56a3c" />
    </svg>
  );
}
