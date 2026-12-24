import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rollingDebtPatches } from "./month-rollover";
import type { MonthItem } from "./types";

function item(partial: Partial<MonthItem> & Pick<MonthItem, "id" | "name" | "kind">): MonthItem {
  return {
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

describe("rollingDebtPatches", () => {
  it("actualiza el mes siguiente con la deuda restante y la cuota pagada", () => {
    const previous = [
      item({
        id: "dec",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 4_000_000,
        monthly_amount: 1_000_000,
        paid_amount: 1_000_000,
        remaining_amount: 0,
      }),
    ];
    const existing = [
      item({
        id: "jan",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 4_000_000,
        monthly_amount: 1_000_000,
        paid_amount: 0,
        remaining_amount: 1_000_000,
        next_month_balance: 3_000_000,
      }),
    ];
    const [patch] = rollingDebtPatches(existing, previous);
    assert.equal(patch.total_amount, 3_000_000);
    assert.equal(patch.monthly_amount, 1_000_000);
    assert.equal(patch.remaining_amount, 1_000_000);
    assert.equal(patch.next_month_balance, 2_000_000);
  });

  it("reemplaza una cuota vieja calculada por promedio", () => {
    const previous = [
      item({
        id: "dec",
        name: "TC ITAU",
        kind: "card",
        total_amount: 4_500_000,
        monthly_amount: 1_200_000,
        paid_amount: 1_200_000,
        remaining_amount: 0,
      }),
    ];
    const existing = [
      item({
        id: "jan",
        name: "TC ITAU",
        kind: "card",
        total_amount: 3_300_000,
        monthly_amount: 1_000_000,
        paid_amount: 0,
        remaining_amount: 1_000_000,
        next_month_balance: 2_300_000,
      }),
    ];
    const [patch] = rollingDebtPatches(existing, previous, [
      { year: 2026, month: 10, debtKey: "id:TC ITAU", name: "TC ITAU", monthlyAmount: 900_000, paidAmount: 900_000 },
      { year: 2026, month: 11, debtKey: "id:TC ITAU", name: "TC ITAU", monthlyAmount: 1_100_000, paidAmount: 1_100_000 },
    ]);
    assert.equal(patch.total_amount, 3_300_000);
    assert.equal(patch.monthly_amount, 1_200_000);
  });

  it("marca como saldada la deuda que ya se pagó completa", () => {
    const previous = [
      item({
        id: "dec",
        name: "TC GNB",
        kind: "card",
        total_amount: 428_369,
        monthly_amount: 428_369,
        paid_amount: 428_369,
        remaining_amount: 0,
      }),
    ];
    const existing = [
      item({
        id: "jan",
        name: "TC GNB",
        kind: "card",
        total_amount: 428_369,
        monthly_amount: 428_369,
        paid_amount: 0,
        remaining_amount: 428_369,
      }),
    ];
    const [patch] = rollingDebtPatches(existing, previous);
    assert.equal(patch.total_amount, 0);
    assert.equal(patch.monthly_amount, 0);
    assert.equal(patch.months_remaining, 0);
  });

  it("conserva una cuota ya editada en el mes siguiente", () => {
    const previous = [
      item({
        id: "dec",
        name: "Prestamo Casa",
        kind: "loan",
        total_amount: 4_000_000,
        monthly_amount: 800_000,
        paid_amount: 1_000_000,
        remaining_amount: 0,
      }),
    ];
    const existing = [
      item({
        id: "jan",
        name: "Prestamo Casa",
        kind: "loan",
        total_amount: 4_000_000,
        monthly_amount: 700_000,
        paid_amount: 0,
        remaining_amount: 700_000,
        next_month_balance: 3_300_000,
      }),
    ];
    const [patch] = rollingDebtPatches(existing, previous);
    assert.equal(patch.total_amount, 3_000_000);
    assert.equal(patch.monthly_amount, 700_000);
    assert.equal(patch.remaining_amount, 700_000);
    assert.equal(patch.next_month_balance, 2_300_000);
  });
});
