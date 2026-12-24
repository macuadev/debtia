import { isPaidOff, isRecurringBill, isSettledMarker, nextMonthDefaultCuota, nextMonthTotalDebt, remainingTotalDebt, settledMarkerFields } from "@/lib/debt-balance";
import type { MonthItem } from "@/lib/types";
import { debtKey, type HistorySpend, type ProjectedItem } from "@/lib/projection";

export function sourceForProjection(items: MonthItem[], projected: ProjectedItem): MonthItem | undefined {
  return items.find((item) => item.id === projected.sourceId || debtKey(item) === projected.debtKey);
}

type RollingPatch = Pick<
  MonthItem,
  "id" | "total_amount" | "monthly_amount" | "paid_amount" | "remaining_amount" | "next_month_balance" | "months_remaining"
>;

function money(value: unknown): number {
  return Math.round(Number(value) || 0);
}

function recentCardAverage(source: MonthItem, history: HistorySpend[]): number | null {
  const key = debtKey(source);
  const name = source.name.trim().toLowerCase();
  const amounts = history
    .filter((row) => row.debtKey === key || row.name.trim().toLowerCase() === name)
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .slice(-3)
    .map((row) => money(row.monthlyAmount) || money(row.paidAmount))
    .filter((amount) => amount > 0);
  if (!amounts.length) return null;
  return Math.round(amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length);
}

function legacyAutoCuota(source: MonthItem, history: HistorySpend[]): number[] {
  const monthly = money(source.monthly_amount);
  const paid = money(source.paid_amount);
  const remaining = remainingTotalDebt(source);
  const extraPaid = Math.max(0, paid - monthly);
  const values = [monthly, remaining, Math.min(monthly || remaining, remaining || monthly)];
  if (source.kind === "card" && source.months_remaining == null) {
    const average = recentCardAverage(source, history);
    if (average) values.push(average, Math.min(average, remaining || average));
  }
  if (extraPaid > 0 && source.months_remaining != null) {
    let left = Number(source.months_remaining);
    if (Number.isFinite(left)) {
      if (paid >= monthly && monthly > 0) left -= 1;
      left -= Math.floor(extraPaid / Math.max(monthly, 1));
      left = Math.max(0, left);
      if (left > 0 && remaining > 0) values.push(Math.min(monthly || remaining, Math.round(remaining / left), remaining));
    }
  }
  return values;
}

function keepsEditedCuota(item: MonthItem, source: MonthItem, defaultCuota: number, history: HistorySpend[]): boolean {
  if (isSettledMarker(item)) return false;
  const current = money(item.monthly_amount);
  if (current === defaultCuota) return false;
  if (legacyAutoCuota(source, history).includes(current)) return false;
  return true;
}

function carriedMonthsRemaining(source: MonthItem): number | null {
  if (source.months_remaining == null) return null;
  const remaining = Number(source.months_remaining);
  if (!Number.isFinite(remaining)) return null;
  const monthly = money(source.monthly_amount);
  const paid = money(source.paid_amount);
  let left = remaining;
  if (money(source.remaining_amount) <= 0 || (monthly > 0 && paid >= monthly)) left -= 1;
  if (paid > monthly && monthly > 0) left -= Math.floor((paid - monthly) / monthly);
  return Math.max(0, left);
}

export function rollingDebtPatches(
  existing: MonthItem[],
  previous: MonthItem[],
  history: HistorySpend[] = [],
  options?: { refreshAutoCuota?: boolean },
): RollingPatch[] {
  const patches: RollingPatch[] = [];
  for (const item of existing) {
    if (money(item.paid_amount) > 0) continue;
    const source = previous.find((row) => (item.debt_id && row.debt_id === item.debt_id) || row.name.trim().toLowerCase() === item.name.trim().toLowerCase());
    if (!source || isSettledMarker(source)) continue;
    if (isRecurringBill(source)) {
      const amount = money(source.monthly_amount) || money(source.total_amount);
      if (amount <= 0 || money(item.monthly_amount) === amount) continue;
      if (money(item.monthly_amount) !== money(source.monthly_amount) && money(item.monthly_amount) !== money(source.paid_amount)) continue;
      patches.push({
        id: item.id,
        total_amount: amount,
        monthly_amount: amount,
        paid_amount: 0,
        remaining_amount: amount,
        next_month_balance: amount,
        months_remaining: null,
      });
      continue;
    }
    const total = nextMonthTotalDebt(source);
    if (total <= 0) {
      if (!isPaidOff(source) && money(source.paid_amount) < money(source.total_amount) && money(source.total_amount) > 0) continue;
      const marker = settledMarkerFields();
      if (
        money(item.total_amount) === 0 &&
        money(item.monthly_amount) === 0 &&
        money(item.remaining_amount) === 0 &&
        Number(item.months_remaining) === 0
      ) {
        continue;
      }
      patches.push({ id: item.id, ...marker });
      continue;
    }
    const defaultCuota = nextMonthDefaultCuota(source);
    const monthly = !options?.refreshAutoCuota && keepsEditedCuota(item, source, defaultCuota, history) ? money(item.monthly_amount) : defaultCuota;
    const capped = Math.min(Math.max(0, monthly), total);
    const monthsRemaining = carriedMonthsRemaining(source);
    if (
      money(item.total_amount) === total &&
      money(item.monthly_amount) === capped &&
      money(item.remaining_amount) === capped &&
      money(item.next_month_balance) === Math.max(0, total - capped) &&
      (item.months_remaining ?? null) === monthsRemaining
    ) {
      continue;
    }
    patches.push({
      id: item.id,
      total_amount: total,
      monthly_amount: capped,
      paid_amount: money(item.paid_amount),
      remaining_amount: capped,
      next_month_balance: Math.max(0, total - capped),
      months_remaining: monthsRemaining,
    });
  }
  return patches;
}

function itemKey(item: Pick<MonthItem, "debt_id" | "name">): string {
  return item.debt_id ? `id:${item.debt_id}` : `name:${item.name.trim().toLowerCase()}`;
}

function sameDebt(item: MonthItem, projected: ProjectedItem, source?: MonthItem): boolean {
  if (source?.debt_id && item.debt_id && source.debt_id === item.debt_id) return true;
  if (projected.debtKey && item.debt_id && projected.debtKey === `id:${item.debt_id}`) return true;
  return item.name.trim().toLowerCase() === projected.name.trim().toLowerCase();
}

export function missingCarriedItems(input: {
  existing: MonthItem[];
  projected: ProjectedItem[];
  sources: MonthItem[];
  skips: Array<{ debt_key: string; name: string }>;
  userId: string;
  monthId: string;
  makeId: () => string;
}): MonthItem[] {
  const skipped = new Set(
    input.skips.flatMap((skip) => [skip.debt_key, `name:${skip.name.trim().toLowerCase()}`]),
  );
  const missing: MonthItem[] = [];
  for (const projected of input.projected) {
    const settled = projected.monthsRemaining === 0 && projected.monthlyAmount <= 0 && projected.totalAmount <= 0;
    if (settled) continue;
    const source = sourceForProjection(input.sources, projected);
    const key = source ? itemKey(source) : projected.debtKey;
    const nameKey = `name:${projected.name.trim().toLowerCase()}`;
    if (skipped.has(key) || skipped.has(projected.debtKey) || skipped.has(nameKey)) continue;
    if (input.existing.some((item) => sameDebt(item, projected, source))) continue;
    missing.push(
      monthItemFromProjection({
        id: input.makeId(),
        userId: input.userId,
        monthId: input.monthId,
        projected,
        source,
      }),
    );
  }
  return missing;
}

export function missingSettledItems(input: {
  existing: MonthItem[];
  projected: ProjectedItem[];
  sources: MonthItem[];
  userId: string;
  monthId: string;
  makeId: () => string;
}): MonthItem[] {
  const names = new Set(input.existing.map((item) => item.name.trim().toLowerCase()));
  const missing: MonthItem[] = [];
  for (const projected of input.projected) {
    const settled = projected.monthsRemaining === 0 && projected.monthlyAmount <= 0 && projected.totalAmount <= 0;
    if (!settled) continue;
    const key = projected.name.trim().toLowerCase();
    if (names.has(key)) continue;
    missing.push(
      monthItemFromProjection({
        id: input.makeId(),
        userId: input.userId,
        monthId: input.monthId,
        projected,
        source: sourceForProjection(input.sources, projected),
      }),
    );
    names.add(key);
  }
  return missing;
}

export function monthItemFromProjection(input: {
  id: string;
  userId: string;
  monthId: string;
  projected: ProjectedItem;
  source?: MonthItem;
}): MonthItem {
  const settled = input.projected.monthsRemaining === 0 && Math.round(input.projected.monthlyAmount) <= 0 && Math.round(input.projected.totalAmount) <= 0;
  const monthly = Math.max(0, Math.round(input.projected.monthlyAmount) || 0);
  const total = settled ? 0 : Math.max(monthly, Math.round(input.projected.totalAmount) || 0);
  const marker = settled ? settledMarkerFields() : null;
  return {
    id: input.id,
    user_id: input.userId,
    month_id: input.monthId,
    debt_id: input.source?.debt_id ?? null,
    name: input.projected.name,
    kind: input.projected.kind,
    is_subscription: input.projected.isSubscription || input.projected.kind === "subscription",
    total_amount: marker?.total_amount ?? total,
    monthly_amount: marker?.monthly_amount ?? monthly,
    paid_amount: 0,
    remaining_amount: marker?.remaining_amount ?? monthly,
    next_month_balance: marker?.next_month_balance ?? Math.max(0, Math.round(input.projected.remainingBalance) || 0),
    months_remaining: marker?.months_remaining ?? input.projected.monthsRemaining,
    emission_date: null,
    due_date: input.projected.dueDate,
    next_due_date: null,
    icon_url: input.source?.icon_url ?? null,
  };
}
