import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { surplusAfterDebts, surplusTone } from "./surplus";

describe("surplusTone", () => {
  it("marca verde, naranja, neutro y rojo según el sobrante", () => {
    assert.equal(surplusAfterDebts(9_550_000, 3_000_000), 6_550_000);
    assert.equal(surplusTone(9_550_000, 6_550_000), "plenty");
    assert.equal(surplusTone(9_550_000, 400_000), "tight");
    assert.equal(surplusTone(9_550_000, 0), "exact");
    assert.equal(surplusTone(9_550_000, -200_000), "short");
    assert.equal(surplusTone(0, 0), "unknown");
  });
});
