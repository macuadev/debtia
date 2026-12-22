export type SurplusTone = "plenty" | "tight" | "exact" | "short" | "unknown";

export function monthObligations(items: { monthly_amount: number }[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, Math.round(Number(item.monthly_amount) || 0)), 0);
}

export function surplusAfterDebts(salary: number, obligations: number): number {
  return Math.round(Number(salary) || 0) - Math.round(Number(obligations) || 0);
}

export function surplusTone(salary: number, surplus: number): SurplusTone {
  if (!(salary > 0)) return "unknown";
  if (surplus < 0) return "short";
  if (surplus === 0) return "exact";
  if (surplus <= salary * 0.1) return "tight";
  return "plenty";
}

export function surplusLabel(tone: SurplusTone): string {
  if (tone === "plenty") return "Sobra bastante";
  if (tone === "tight") return "Sobra poco";
  if (tone === "exact") return "Alcanza justo";
  if (tone === "short") return "Falta plata";
  return "Cargá el salario";
}

export function surplusCardTone(tone: SurplusTone): "ok" | "warn" | "short" | "exact" | "default" {
  if (tone === "plenty") return "ok";
  if (tone === "tight") return "warn";
  if (tone === "short") return "short";
  if (tone === "exact") return "exact";
  return "default";
}

export function surplusClass(tone: SurplusTone): string {
  if (tone === "plenty") return "text-[var(--ok)]";
  if (tone === "tight") return "text-[var(--warn)]";
  if (tone === "short") return "text-red-400";
  return "text-[var(--ink)]";
}
