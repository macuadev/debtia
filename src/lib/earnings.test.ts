import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { earningsTotal, monthIncome } from "./earnings";

describe("earningsTotal", () => {
  it("suma las ganancias sin tocar el salario", () => {
    assert.equal(earningsTotal([{ amount: 250_000 }, { amount: 80_000 }]), 330_000);
    assert.equal(monthIncome(9_550_000, [{ amount: 250_000 }, { amount: 80_000 }]), 9_880_000);
    assert.equal(monthIncome(9_550_000, []), 9_550_000);
  });
});
