import { describe, expect, it } from "vitest";
import { mergeSale, needsAi, type AiBill } from "./hybrid";
import type { ParsedSale } from "./parse";

const sugar = { name: "sugar", qty: 2, unit: "kg", known: true };

const base: ParsedSale = {
  customer: "Anita",
  items: [sugar],
  total: null,
  payment: "credit",
  missing: ["total"],
};

const ai: AiBill = {
  customer: "Someone Else",
  items: [],
  total: 60,
  payment: "paid",
  missing: [],
  warnings: [],
};

describe("hybrid merge", () => {
  it("asks the AI when customer, total or payment is missing", () => {
    expect(needsAi(base)).toBe(true);
    expect(needsAi({ ...base, total: 60, missing: [] })).toBe(false);
  });

  it("does not ask the AI just because items are missing (items are optional)", () => {
    expect(needsAi({ ...base, items: [], total: 60, missing: [] })).toBe(false);
  });

  it("fills only the empty fields and never overwrites the rule-based values", () => {
    const r = mergeSale(base, ai);
    expect(r.sale.total).toBe(60);
    expect(r.sale.customer).toBe("Anita");
    expect(r.sale.payment).toBe("credit");
    expect(r.aiFilled).toEqual(["total"]);
    expect(r.sale.missing).toEqual([]);
  });

  it("ignores nonsense from the AI", () => {
    const r = mergeSale(base, { ...ai, total: -5 });
    expect(r.sale.total).toBeNull();
    expect(r.aiFilled).toEqual([]);
    expect(r.sale.missing).toEqual(["total"]);
  });

  it("a sale without items is complete when customer, total and payment are known", () => {
    const noItems: ParsedSale = { customer: "Tushar", items: [], total: 700, payment: "credit", missing: [] };
    const r = mergeSale(noItems, ai);
    expect(r.sale.missing).toEqual([]);
    expect(r.sale.items).toEqual([]);
  });

  it("only accepts AI items that have a spoken quantity", () => {
    const noItems: ParsedSale = { customer: "Tushar", items: [], total: null, payment: "credit", missing: ["total"] };
    const vague: AiBill = {
      ...ai,
      items: [
        { name: "saman", quantity: null, unit: null, price: null },
        { name: "oil", quantity: 1, unit: "l", price: null },
      ],
    };
    const r = mergeSale(noItems, vague);
    expect(r.sale.items).toEqual([{ name: "oil", qty: 1, unit: "l", known: false }]);
  });
});