import type { MonthItem } from "@/lib/types";
import { debtKey, type ProjectedItem } from "@/lib/projection";

export function sourceForProjection(items: MonthItem[], projected: ProjectedItem): MonthItem | undefined {
  return items.find((item) => item.id === projected.sourceId || debtKey(item) === projected.debtKey);
}

export function monthItemFromProjection(input: {
  id: string;
  userId: string;
  monthId: string;
  projected: ProjectedItem;
  source?: MonthItem;
}): MonthItem {
  const monthly = Math.max(0, Math.round(input.projected.monthlyAmount) || 0);
  const total = Math.max(monthly, Math.round(input.projected.totalAmount) || 0);
  return {
    id: input.id,
    user_id: input.userId,
    month_id: input.monthId,
    debt_id: input.source?.debt_id ?? null,
    name: input.projected.name,
    kind: input.projected.kind,
    is_subscription: input.projected.isSubscription || input.projected.kind === "subscription",
    total_amount: total,
    monthly_amount: monthly,
    paid_amount: 0,
    remaining_amount: monthly,
    next_month_balance: Math.max(0, Math.round(input.projected.remainingBalance) || 0),
    months_remaining: input.projected.monthsRemaining,
    emission_date: null,
    due_date: input.projected.dueDate,
    next_due_date: null,
    icon_url: input.source?.icon_url ?? null,
  };
}
