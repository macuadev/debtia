import { isSettledMarker } from "@/lib/debt-balance";
import type { MonthItem } from "@/lib/types";

function money(value: unknown): number {
  return Math.round(Number(value) || 0);
}

function isLoan(item: MonthItem): boolean {
  return item.kind === "loan" || (item.kind === "other" && item.months_remaining != null);
}

/** Suma de suscripciones y cuotas de préstamo del mes visible. */
export function monthCommitmentTotal(items: MonthItem[]): number {
  return items.reduce((sum, item) => {
    if (isSettledMarker(item)) return sum;
    if (item.is_subscription || item.kind === "subscription" || isLoan(item)) {
      return sum + Math.max(0, money(item.monthly_amount));
    }
    return sum;
  }, 0);
}

export function monthPaidTotal(items: MonthItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, money(item.paid_amount)), 0);
}
