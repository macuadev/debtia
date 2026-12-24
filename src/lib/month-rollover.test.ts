import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { missingCarriedItems, rollingDebtPatches } from "./month-rollover";
import { projectNextMonth, emptyProjectionPlan } from "./projection";
import type { Month } from "./types";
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

  it("completa enero con la suscripción y el préstamo que diciembre ya tenía", () => {
    const december: Month = {
      id: "dec",
      user_id: "u",
      year: 2026,
      month: 12,
      salary: 5_000_000,
      spent: 0,
      still_to_pay: 0,
      net_total: 0,
      notes: null,
    };
    const previous = [
      item({
        id: "spot",
        name: "Spotify",
        kind: "subscription",
        monthly_amount: 14_000,
        paid_amount: 14_000,
        remaining_amount: 0,
        total_amount: 14_000,
      }),
      item({
        id: "tv",
        name: "TV MAMA",
        kind: "loan",
        total_amount: 318_000,
        monthly_amount: 106_000,
        paid_amount: 106_000,
        remaining_amount: 0,
      }),
    ];
    const projection = projectNextMonth({
      currentMonth: december,
      currentItems: previous,
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
      preview: true,
    });
    const january = [
      item({
        id: "jan-card",
        name: "TC FAMILIAR",
        kind: "card",
        monthly_amount: 200_000,
        total_amount: 200_000,
      }),
    ];
    const missing = missingCarriedItems({
      existing: january,
      projected: projection.items,
      sources: previous,
      skips: [],
      userId: "u",
      monthId: "jan",
      makeId: () => "new",
    });
    const spotify = missing.find((row) => row.name === "Spotify");
    const loan = missing.find((row) => row.name === "TV MAMA");
    assert.equal(spotify?.monthly_amount, 14_000);
    assert.equal(loan?.total_amount, 212_000);
    assert.equal(loan?.monthly_amount, 106_000);
  });

  it("reabre febrero si enero todavía debe la tarjeta", () => {
    const january = [
      item({
        id: "jan",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 2_000_000,
        monthly_amount: 2_000_000,
        paid_amount: 0,
        remaining_amount: 2_000_000,
      }),
    ];
    const february = [
      item({
        id: "feb",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 0,
        monthly_amount: 0,
        paid_amount: 0,
        remaining_amount: 0,
        next_month_balance: 0,
        months_remaining: 0,
      }),
    ];
    const [patch] = rollingDebtPatches(february, january);
    assert.equal(patch.total_amount, 2_000_000);
    assert.equal(patch.monthly_amount, 2_000_000);
    assert.equal(patch.remaining_amount, 2_000_000);
  });

  it("al cambiar el pago, recalcula la cuota automática del mes siguiente", () => {
    const january = [
      item({
        id: "jan",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 2_000_000,
        monthly_amount: 2_000_000,
        paid_amount: 0,
        remaining_amount: 2_000_000,
      }),
    ];
    const february = [
      item({
        id: "feb",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 1_500_000,
        monthly_amount: 500_000,
        paid_amount: 0,
        remaining_amount: 500_000,
      }),
    ];
    const [patch] = rollingDebtPatches(february, january, [], { refreshAutoCuota: true });
    assert.equal(patch.total_amount, 2_000_000);
    assert.equal(patch.monthly_amount, 2_000_000);
  });

  it("arrastra un pago parcial de enero a febrero y marzo", () => {
    const january = [
      item({
        id: "jan",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 1_000_000,
        monthly_amount: 1_000_000,
        paid_amount: 500_000,
        remaining_amount: 500_000,
      }),
    ];
    const february = [
      item({
        id: "feb",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 1_000_000,
        monthly_amount: 1_000_000,
        paid_amount: 0,
        remaining_amount: 1_000_000,
      }),
    ];
    const [febPatch] = rollingDebtPatches(february, january);
    assert.equal(febPatch.total_amount, 500_000);
    const februaryUpdated = [{ ...february[0], ...febPatch }];
    const march = [
      item({
        id: "mar",
        name: "TC EJEMPLO",
        kind: "card",
        total_amount: 0,
        monthly_amount: 0,
        paid_amount: 0,
        remaining_amount: 0,
        months_remaining: 0,
      }),
    ];
    const [marPatch] = rollingDebtPatches(march, februaryUpdated);
    assert.equal(marPatch.total_amount, 500_000);
    assert.equal(marPatch.monthly_amount, 500_000);
  });

  it("no vuelve a crear una deuda que el usuario quitó de ese mes", () => {
    const previous = [
      item({
        id: "spot",
        name: "Spotify",
        kind: "subscription",
        monthly_amount: 14_000,
        paid_amount: 14_000,
        total_amount: 14_000,
      }),
    ];
    const missing = missingCarriedItems({
      existing: [],
      projected: [
        {
          sourceId: "spot",
          debtKey: "Spotify",
          name: "Spotify",
          kind: "subscription",
          isSubscription: true,
          monthlyAmount: 14_000,
          baseMonthlyAmount: 14_000,
          totalAmount: 14_000,
          remainingBalance: 14_000,
          monthsRemaining: null,
          dueDate: null,
          extraPaidThisMonth: 0,
          extraInstallments: 0,
          cuotaAfterPlan: 14_000,
          note: "",
        },
      ],
      sources: previous,
      skips: [{ debt_key: "Spotify", name: "Spotify" }],
      userId: "u",
      monthId: "jan",
      makeId: () => "new",
    });
    assert.equal(missing.length, 0);
  });
});
