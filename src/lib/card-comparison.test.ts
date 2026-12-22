import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCardComparisons, cardSpendAmount } from "./card-comparison";

describe("buildCardComparisons", () => {
  it("compara enero entre años y usa la meta del año siguiente", () => {
    const rows = buildCardComparisons({
      month: 1,
      previousYear: 2025,
      currentYear: 2026,
      goalYear: 2027,
      spends: [
        { year: 2025, month: 1, name: "TC ITAU", debtKey: "itau", amount: 4_000_000 },
        { year: 2026, month: 1, name: "TC ITAU", debtKey: "itau", amount: 3_000_000 },
        { year: 2026, month: 2, name: "TC ITAU", debtKey: "itau", amount: 1_000_000 },
      ],
      goals: [{ year: 2027, month: 1, debtKey: "itau", goal: 2_000_000 }],
    });

    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.previousAmount, 4_000_000);
    assert.equal(rows[0]?.currentAmount, 3_000_000);
    assert.equal(rows[0]?.goal, 2_000_000);
    const year2026 = rows[0]?.years.find((year) => year.year === 2026);
    assert.equal(year2026?.total, 4_000_000);
    assert.equal(year2026?.monthsWithData, 2);
    assert.equal(year2026?.average, 2_000_000);
  });

  it("promedia solo los meses que tienen dato", () => {
    const rows = buildCardComparisons({
      month: 1,
      previousYear: 2023,
      currentYear: 2024,
      goalYear: 2025,
      spends: [
        { year: 2024, month: 1, name: "Visa", debtKey: "visa", amount: 900_000 },
        { year: 2024, month: 6, name: "Visa", debtKey: "visa", amount: 300_000 },
      ],
      goals: [],
    });

    const year = rows[0]?.years.find((entry) => entry.year === 2024);
    assert.equal(rows[0]?.previousAmount, null);
    assert.equal(year?.monthsWithData, 2);
    assert.equal(year?.total, 1_200_000);
    assert.equal(year?.average, 600_000);
  });

  it("usa el monto mensual y, si falta, lo pagado", () => {
    assert.equal(cardSpendAmount(1_500_000, 200_000), 1_500_000);
    assert.equal(cardSpendAmount(0, 250_000), 250_000);
  });
});
