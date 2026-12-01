import { describe, expect, it } from "vitest";
import { cashFlowSankey } from "@/lib/sankey";

describe("cash-flow Sankey", () => {
  it("sends income to categories and to savings", () => {
    const data = cashFlowSankey(5000, [
      { name: "Home", amount: 2000 },
      { name: "Food", amount: 1000 },
    ]);
    expect(data.nodes.map((node) => node.name)).toEqual(["income", "Home", "Food", "saved"]);
    expect(data.links).toEqual([
      { source: 0, target: 1, value: 2000 },
      { source: 0, target: 2, value: 1000 },
      { source: 0, target: 3, value: 2000 },
    ]);
  });

  it("drops tiny categories and omits savings when overspent", () => {
    const data = cashFlowSankey(100, [
      { name: "Tiny", amount: 0.5 },
      { name: "Big", amount: 150 },
    ]);
    expect(data.nodes.map((node) => node.name)).toEqual(["income", "Big"]);
    expect(data.links).toEqual([{ source: 0, target: 1, value: 150 }]);
  });
});
