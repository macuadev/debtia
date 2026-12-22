import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loanPayoff } from "./loan-payoff";
import type { MonthItem } from "./types";

function loan(partial: Partial<MonthItem> = {}): MonthItem {
  return {
    id: "1",
    user_id: "u",
    month_id: "m",
    debt_id: null,
    name: "Prestamo Atlas",
    kind: "loan",
    is_subscription: false,
    total_amount: 7_000_000,
    monthly_amount: 500_000,
    paid_amount: 0,
    remaining_amount: 500_000,
    next_month_balance: 6_500_000,
    months_remaining: 14,
    emission_date: null,
    due_date: "2027-01-20",
    next_due_date: null,
    icon_url: null,
    ...partial,
  };
}

describe("loanPayoff", () => {
  it("cuenta la cuota impaga de este mes y la fecha de la última cuota", () => {
    const payoff = loanPayoff(loan(), 2027, 1);
    assert.equal(payoff?.paymentsLeft, 14);
    assert.equal(payoff?.label, "20/02/2028");
  });

  it("si la cuota del mes ya está paga, el plazo baja un mes", () => {
    const payoff = loanPayoff(loan({ paid_amount: 500_000, remaining_amount: 0 }), 2027, 1);
    assert.equal(payoff?.paymentsLeft, 13);
    assert.equal(payoff?.label, "20/01/2028");
  });
});
