import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isPaidOff, isSettledMarker, nextMonthDefaultCuota, nextMonthTotalDebt, remainingTotalDebt, settledCongrats } from "./debt-balance";
import type { MonthItem } from "./types";

function item(partial: Partial<MonthItem> & Pick<MonthItem, "name" | "kind">): MonthItem {
  return {
    id: partial.name,
    user_id: "u",
    month_id: "m1",
    debt_id: partial.name,
    is_subscription: partial.kind === "subscription",
    total_amount: 0,
    monthly_amount: 0,
    paid_amount: 0,
    remaining_amount: 0,
    next_month_balance: 0,
    months_remaining: null,
    emission_date: null,
    due_date: "2026-12-10",
    next_due_date: "2027-01-10",
    icon_url: null,
    ...partial,
  };
}

describe("remainingTotalDebt", () => {
  it("baja el saldo de la tarjeta después de pagar este mes", () => {
    const card = item({
      name: "TC ITAU",
      kind: "card",
      total_amount: 4_400_000,
      monthly_amount: 2_400_000,
      paid_amount: 2_400_000,
      remaining_amount: 0,
      next_month_balance: 2_000_000,
    });
    assert.equal(remainingTotalDebt(card), 2_000_000);
    assert.equal(isPaidOff(card), false);
  });

  it("deja la tarjeta en cero cuando se paga el total", () => {
    const card = item({
      name: "TC ITAU",
      kind: "card",
      total_amount: 2_000_000,
      monthly_amount: 2_000_000,
      paid_amount: 2_000_000,
      remaining_amount: 0,
      next_month_balance: 0,
    });
    assert.equal(remainingTotalDebt(card), 0);
    assert.equal(isPaidOff(card), true);
  });

  it("no marca una suscripción pagada como deuda saldada", () => {
    const sub = item({
      name: "Internet",
      kind: "subscription",
      is_subscription: true,
      total_amount: 180_000,
      monthly_amount: 180_000,
      paid_amount: 180_000,
      remaining_amount: 0,
    });
    assert.equal(remainingTotalDebt(sub), 0);
    assert.equal(isPaidOff(sub), false);
  });

  it("reconoce el marcador del mes siguiente", () => {
    const settled = item({
      name: "Prestamo Itaú",
      kind: "loan",
      months_remaining: 0,
    });
    assert.equal(isSettledMarker(settled), true);
    assert.equal(remainingTotalDebt(settled), 0);
    assert.match(settledCongrats(settled), /préstamo de Prestamo Itaú/);
  });

  it("pasa al mes siguiente la deuda menos lo pagado y la misma cuota", () => {
    const card = item({
      name: "TC EJEMPLO",
      kind: "card",
      total_amount: 4_000_000,
      monthly_amount: 1_000_000,
      paid_amount: 1_000_000,
      remaining_amount: 0,
    });
    assert.equal(remainingTotalDebt(card), 3_000_000);
    assert.equal(nextMonthTotalDebt(card), 3_000_000);
    assert.equal(nextMonthDefaultCuota(card), 1_000_000);
  });
});
