import type { MonthItem } from "@/lib/types";

function money(value: unknown): number {
  const n = Math.round(Number(value) || 0);
  return Number.isFinite(n) ? n : 0;
}

function addMonths(year: number, month: number, offset: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + offset;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function paymentsLeft(item: MonthItem): number | null {
  const monthly = money(item.monthly_amount);
  const remainingBalance = Math.max(money(item.next_month_balance), Math.max(0, money(item.total_amount) - money(item.paid_amount)));
  let left = item.months_remaining == null ? null : Math.max(0, Math.round(Number(item.months_remaining)));
  if (left == null && monthly > 0 && remainingBalance > 0) {
    left = Math.ceil(remainingBalance / monthly);
  }
  if (left == null) return null;
  if (money(item.remaining_amount) <= 0 && left > 0) left -= 1;
  return Math.max(0, left);
}

export function loanPayoff(item: MonthItem, year: number, month: number): {
  paymentsLeft: number;
  year: number;
  month: number;
  label: string;
} | null {
  if (item.kind !== "loan" && !(item.kind === "other" && item.months_remaining != null)) return null;
  const left = paymentsLeft(item);
  if (left == null) return null;
  if (left <= 0) {
    return { paymentsLeft: 0, year, month, label: "Ya está pago" };
  }
  const last = addMonths(year, month, left - 1);
  const dueDay = item.due_date?.slice(8, 10);
  const label = dueDay
    ? `${dueDay}/${String(last.month).padStart(2, "0")}/${last.year}`
    : `${String(last.month).padStart(2, "0")}/${last.year}`;
  return { paymentsLeft: left, year: last.year, month: last.month, label };
}
