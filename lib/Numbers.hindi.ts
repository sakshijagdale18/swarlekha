import { describe, expect, it } from "vitest";
import { parseNumber } from "./numbers";
import { tokenize } from "./parse";

function value(text: string) {
  return parseNumber(tokenize(text), 0)?.value ?? null;
}

describe("Hindi and Marathi numbers 21 to 99 and hundreds", () => {
  it.each([
    ["ek sau paitees", 135],
    ["ek sau assi", 180],
    ["do sau pachas", 250],
    ["teen sau bees", 320],
    ["saat sau", 700],
    ["paanch sau", 500],
    ["sava sau", 125],
    ["dedh sau", 150],
    ["shambhar", 100],
    ["saath", 60],
    ["saat", 7],
    ["pachchis", 25],
    ["pachpan", 55],
    ["sattar", 70],
    ["donshe vees", 220],
    ["एक सौ पैंतीस", 135],
    ["पचहत्तर", 75],
    ["twenty five", 25],
    ["one hundred twenty", 120],
  ])("%s = %d", (text, expected) => {
    expect(value(text)).toBe(expected);
  });
});