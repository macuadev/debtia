import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { monthCommitmentTotal, monthPaidTotal } from "./month-totals";
import type { MonthItem } from "./types";

function item(partial: Partial<MonthItem> & Pick<MonthItem, "name" | "kind">): MonthItem {
  return {
    id: partial.name,
    user_id: "u",
    month_id: "m",
    debt_id: partial.name,
    is_subscription: partial.kind === "subscription",
    total_amount: 0,
    monthly_amount: 0,
    paid_amount: 0,
    remaining_amount: 0,
    next_month_balance: 0,
    months_remaining: null,
    emission_date: null,
    due_date: null,
    next_due_date: null,
    icon_url: null,
    ...partial,
  };
}

describe("monthCommitmentTotal", () => {
  it("suma suscripciones y cuotas de préstamo, y aparte lo pagado", () => {
    const items = [
      item({ name: "Spotify", kind: "subscription", monthly_amount: 14_000, paid_amount: 14_000 }),
      item({ name: "Dentista", kind: "subscription", monthly_amount: 100_000, paid_amount: 0 }),
      item({ name: "TV MAMA", kind: "loan", monthly_amount: 106_000, paid_amount: 106_000, total_amount: 318_000 }),
      item({ name: "TC ITAU", kind: "card", monthly_amount: 1_000_000, paid_amount: 200_000 }),
    ];
    assert.equal(monthCommitmentTotal(items), 220_000);
    assert.equal(monthPaidTotal(items), 320_000);
  });
});
