import { settledMarkerFields } from "@/lib/debt-balance";
import type { MonthItem } from "@/lib/types";
import { debtKey, type ProjectedItem } from "@/lib/projection";

export function sourceForProjection(items: MonthItem[], projected: ProjectedItem): MonthItem | undefined {
  return items.find((item) => item.id === projected.sourceId || debtKey(item) === projected.debtKey);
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
