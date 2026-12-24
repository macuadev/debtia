import type { MonthItem } from "@/lib/types";

function money(value: unknown): number {
  const n = Math.round(Number(value) || 0);
  return Number.isFinite(n) ? n : 0;
}

export function isRecurringBill(item: Pick<MonthItem, "kind" | "is_subscription" | "months_remaining" | "total_amount" | "monthly_amount">): boolean {
  if (item.is_subscription || item.kind === "subscription") return true;
  if (item.kind === "savings") return false;
  return item.kind === "other" && item.months_remaining == null && money(item.total_amount) <= money(item.monthly_amount);
}

export function isSettledMarker(
  item: Pick<MonthItem, "monthly_amount" | "remaining_amount" | "paid_amount" | "total_amount" | "next_month_balance" | "months_remaining">,
): boolean {
  return (
    money(item.monthly_amount) <= 0 &&
    money(item.remaining_amount) <= 0 &&
    money(item.paid_amount) <= 0 &&
    money(item.total_amount) <= 0 &&
    money(item.next_month_balance) <= 0 &&
    Number(item.months_remaining) === 0
  );
}

/** Deuda con la que arranca el mes, antes de restar lo pagado. */
export function monthStartingDebt(item: MonthItem): number {
  if (isSettledMarker(item)) return 0;
  const monthly = money(item.monthly_amount);
  const total = money(item.total_amount);
  if (isRecurringBill(item)) return monthly || total;
  if (total > 0) return total;
  return Math.max(0, monthly);
}

/** Saldo total pendiente después de los pagos de este mes. */
export function remainingTotalDebt(item: MonthItem): number {
  if (isSettledMarker(item)) return 0;
  const paid = money(item.paid_amount);
  if (isRecurringBill(item)) {
    return Math.max(0, monthStartingDebt(item) - paid);
  }
  return Math.max(0, monthStartingDebt(item) - paid);
}

/** Deuda total del mes siguiente: lo que había este mes menos lo pagado. */
export function nextMonthTotalDebt(item: MonthItem): number {
  if (isSettledMarker(item)) return 0;
  if (isRecurringBill(item)) return monthStartingDebt(item);
  return remainingTotalDebt(item);
}

/** Cuota por defecto del mes siguiente: lo pagado este mes, o la cuota actual si todavía no se pagó. */
export function nextMonthDefaultCuota(item: MonthItem): number {
  const nextTotal = nextMonthTotalDebt(item);
  if (nextTotal <= 0 && !isRecurringBill(item)) return 0;
  const paid = money(item.paid_amount);
  const monthly = money(item.monthly_amount);
  const cuota = paid > 0 ? paid : monthly;
  if (isRecurringBill(item)) return cuota || monthly;
  return Math.min(cuota, nextTotal);
}

export function isPaidOff(item: MonthItem): boolean {
  if (isSettledMarker(item) || isRecurringBill(item) || item.kind === "savings") return false;
  const cuotaPaid = money(item.remaining_amount) <= 0 && money(item.paid_amount) >= money(item.monthly_amount);
  return cuotaPaid && remainingTotalDebt(item) <= 0 && (money(item.paid_amount) > 0 || money(item.monthly_amount) <= 0);
}

export function settledCongrats(item: Pick<MonthItem, "name" | "kind">): string {
  const name = item.name.trim();
  if (item.kind === "loan") return `Felicitaciones, pagaste todo tu préstamo de ${name}`;
  if (item.kind === "card") return `Felicitaciones, pagaste toda tu tarjeta ${name}`;
  if (item.kind === "subscription") return `Felicitaciones, pagaste todo tu ${name}`;
  return `Felicitaciones, pagaste tu ${name}`;
}

export function settledMarkerFields(): Pick<
  MonthItem,
  "total_amount" | "monthly_amount" | "paid_amount" | "remaining_amount" | "next_month_balance" | "months_remaining"
> {
  return {
    total_amount: 0,
    monthly_amount: 0,
    paid_amount: 0,
    remaining_amount: 0,
    next_month_balance: 0,
    months_remaining: 0,
  };
}
