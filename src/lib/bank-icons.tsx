import type { ReactNode } from "react";

export type BankBrand =
  | "spotify"
  | "microsoft"
  | "itau"
  | "atlas"
  | "gnb"
  | "sudameris"
  | "ueno"
  | "card"
  | "other";

export function detectBank(name: string): BankBrand {
  const n = name.trim().toLowerCase();
  if (n.includes("spotify")) return "spotify";
  if (n.includes("microsoft")) return "microsoft";
  if (n.includes("itau") || n.includes("itaú")) return "itau";
  if (n.includes("atlas")) return "atlas";
  if (n.includes("gnb")) return "gnb";
  if (n.includes("sudameris")) return "sudameris";
  if (n.includes("ueno")) return "ueno";
  if (
    n.includes("tc ") ||
    n.startsWith("tc") ||
    n.endsWith(" tc") ||
    n.includes(" tarjeta") ||
    n.includes("tarjeta")
  ) {
    return "card";
  }
  return "other";
}

function Badge({
  bg,
  children,
  title,
}: {
  bg: string;
  children: ReactNode;
  title: string;
}) {
  return (
    <span
      title={title}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-sm ring-1 ring-white/15"
      style={{ background: bg }}
      aria-hidden
    >
      {children}
    </span>
  );
}

function BrandImage({
  src,
  title,
  bg,
  box = "h-8 w-8",
  pad = "",
  rounded = "rounded-lg",
}: {
  src: string;
  title: string;
  bg: string;
  box?: string;
  pad?: string;
  rounded?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden shadow-sm ring-1 ring-white/15 ${box} ${rounded} ${pad}`}
      style={{ background: bg }}
      aria-hidden
    >
      <img src={src} alt="" draggable={false} className="h-full w-full object-contain" />
    </span>
  );
}

export function BankIcon({
  name,
  iconUrl,
  className = "",
}: {
  name: string;
  iconUrl?: string | null;
  className?: string;
}) {
  if (iconUrl) {
    return <BrandImage src={iconUrl} title={name} bg="#ffffff" pad="p-0.5" />;
  }

  const brand = detectBank(name);

  if (brand === "spotify") {
    return (
      <BrandImage src="/brands/spotify.svg" title="Spotify" bg="transparent" rounded="rounded-full" />
    );
  }

  if (brand === "microsoft") {
    return (
      <BrandImage src="/brands/microsoft.svg" title="Microsoft" bg="#ffffff" pad="p-1.5" />
    );
  }

  if (brand === "itau") {
    return (
      <BrandImage src="/brands/itau.svg" title="Itaú" bg="#FF6200" pad="p-1" rounded="rounded-xl" />
    );
  }

  if (brand === "atlas") {
    return <BrandImage src="/brands/atlas.svg" title="Banco Atlas" bg="#ffffff" />;
  }

  if (brand === "gnb") {
    return <BrandImage src="/brands/gnb.svg" title="Banco GNB" bg="#ffffff" pad="p-1" />;
  }

  if (brand === "sudameris") {
    return (
      <Badge bg="#C8102E" title="Sudameris">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <path
            d="M16 6c-4.2 0-7.2 2.4-7.2 5.8 0 2.5 1.5 4.1 4.4 5.1l2.1.7c1.7.55 2.4 1.1 2.4 2.1 0 1.2-1.1 2-2.9 2-1.7 0-3-.7-3.8-1.9l-2.3 1.5C9.8 23.4 12.2 25 16 25c4.3 0 7.3-2.3 7.3-5.9 0-2.6-1.6-4.2-4.8-5.3l-2.2-.75c-1.5-.5-2.1-1.05-2.1-1.95 0-1.1 1-1.85 2.6-1.85 1.5 0 2.7.6 3.5 1.6l2.2-1.5C21.6 7.4 19.2 6 16 6Z"
            fill="#fff"
          />
        </svg>
      </Badge>
    );
  }

  if (brand === "ueno") {
    return (
      <Badge bg="#111111" title="ueno">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <rect x="7" y="9" width="18" height="14" rx="3" stroke="#A8FF4A" strokeWidth="2" />
          <path d="M11 16.5h10" stroke="#A8FF4A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </Badge>
    );
  }

  if (brand === "card") {
    return (
      <Badge bg="#2A3D35" title="Tarjeta">
        <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
          <rect x="5" y="9" width="22" height="14" rx="2.5" stroke="#9BB0A6" strokeWidth="1.8" />
          <path d="M5 14h22" stroke="#9BB0A6" strokeWidth="1.8" />
          <path d="M9 20h6" stroke="#5DCC9A" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </Badge>
    );
  }

  return (
    <Badge bg="#24352E" title="Deuda">
      <svg viewBox="0 0 32 32" className={`h-5 w-5 ${className}`} fill="none">
        <circle cx="16" cy="16" r="9" stroke="#9BB0A6" strokeWidth="1.8" />
        <path d="M16 11v6l3.5 2" stroke="#9BB0A6" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Badge>
  );
}
