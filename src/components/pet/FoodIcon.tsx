export function FoodIcon({ className = "h-4 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 24" className={className} aria-hidden>
      <ellipse cx="9" cy="14" rx="5.2" ry="3.4" fill="#c47a3c" transform="rotate(-18 9 14)" />
      <ellipse cx="16.5" cy="11" rx="5.6" ry="3.6" fill="#a35b28" transform="rotate(12 16.5 11)" />
      <ellipse cx="23.5" cy="15" rx="5" ry="3.2" fill="#8a4a22" transform="rotate(-8 23.5 15)" />
      <ellipse cx="13" cy="17.5" rx="4.4" ry="2.8" fill="#d4924e" transform="rotate(8 13 17.5)" />
      <ellipse cx="20" cy="17" rx="4.2" ry="2.6" fill="#b56a32" transform="rotate(-14 20 17)" />
      <ellipse cx="8.2" cy="13.2" rx="1.5" ry="0.8" fill="#f0c48a" opacity="0.7" />
      <ellipse cx="16" cy="10.2" rx="1.6" ry="0.8" fill="#f0c48a" opacity="0.65" />
    </svg>
  );
}
