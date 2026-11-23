import { describe, it, expect } from "vitest";
import { parseSale } from "./parse";

type Expected = {
  customer: string | null;
  items: [string, number, string][];
  total: number | null;
  payment: "credit" | "paid" | "unknown";
};

const cases: [string, string, Expected][] = [
  ["Hindi, Latin letters",
    "Ramesh ko do kilo cheeni, ek packet chai patti, total do sau bees, udhaar.",
    { customer: "Ramesh", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "credit" }],
  ["Marathi, Latin letters (donshe = 200)",
    "Ramesh la don kilo sakhar, ek packet chaha patti, ekun donshe vees, udhaar",
    { customer: "Ramesh", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "credit" }],
  ["English",
    "Two kilos of sugar and one packet of tea for Ramesh, two hundred twenty rupees, on credit.",
    { customer: "Ramesh", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "credit" }],
  ["Hindi, Devanagari",
    "रमेश को दो किलो चीनी एक पैकेट चाय पत्ती टोटल दो सौ बीस उधार",
    { customer: "रमेश", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "credit" }],
  ["Digits instead of words",
    "Ramesh ko 2 kilo cheeni 1 packet chai patti total 220 udhaar",
    { customer: "Ramesh", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "credit" }],
  ["Marathi, Devanagari",
    "रमेश ला दोन किलो साखर एकूण दोनशे वीस उधारी",
    { customer: "रमेश", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["sava sau = 125, no total word",
    "Sunita ko ek litre tel, sava sau rupaye, udhaar",
    { customer: "Sunita", items: [["oil", 1, "l"]], total: 125, payment: "credit" }],
  ["dedh kilo = 1.5, paid",
    "Meena ko dedh kilo atta, total ek sau pachas, paid",
    { customer: "Meena", items: [["atta", 1.5, "kg"]], total: 150, payment: "paid" }],
  ["saade teen = 3.5",
    "Ramesh ko saade teen kilo cheeni, total teen sau, udhaar",
    { customer: "Ramesh", items: [["sugar", 3.5, "kg"]], total: 300, payment: "credit" }],
  ["unknown item is kept, not dropped",
    "Ramesh ko ek packet maggi total 14 cash",
    { customer: "Ramesh", items: [["maggi", 1, "packet"]], total: 14, payment: "paid" }],
  ["missing details are reported",
    "do kilo cheeni",
    { customer: null, items: [["sugar", 2, "kg"]], total: null, payment: "unknown" }],
  ["noise gives nothing",
    "hmm uh",
    { customer: null, items: [], total: null, payment: "unknown" }],
  ["attached unit and rupee sign",
    "Ramesh ko 2kg cheeni ₹1,200 udhaar",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 1200, payment: "credit" }],
  ["English sentence from real Chrome output (item before quantity, stray word T1)",
    "Ramesh is taking sugar 2 kg T1 total 220 payment is credit",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["customer keyword",
    "customer Ramesh sugar 2 kg tea 1 packet total 220 payment cash",
    { customer: "Ramesh", items: [["sugar", 2, "kg"], ["tea", 1, "packet"]], total: 220, payment: "paid" }],
  ["customer name is ...",
    "customer name is Ramesh, sugar 2 kg, total 220, payment credit",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["Devanagari loanwords (ग्राहक, क्रेडिट)",
    "ग्राहक रमेश चीनी 2 किलो टोटल 220 पेमेंट क्रेडिट",
    { customer: "रमेश", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["Devanagari cash",
    "कस्टमर रमेश शुगर 2 किलो टोटल 220 पेमेंट कैश",
    { customer: "रमेश", items: [["sugar", 2, "kg"]], total: 220, payment: "paid" }],
  ["not paid means credit",
    "Ramesh took 2 kg sugar total 220 not paid",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["ne + li",
    "Ramesh ne do kilo cheeni li total 220 payment udhar",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["one-letter spelling slip (kredit)",
    "customer Ramesh sugar 2 kg total 220 payment kredit",
    { customer: "Ramesh", items: [["sugar", 2, "kg"]], total: 220, payment: "credit" }],
  ["'total is' is not a customer",
    "total is 220 sugar 2 kg",
    { customer: null, items: [["sugar", 2, "kg"]], total: 220, payment: "unknown" }],
];

describe("parseSale", () => {
  it.each(cases)("%s", (_label, text, expected) => {
    const r = parseSale(text);
    expect({
      customer: r.customer,
      items: r.items.map((i) => [i.name, i.qty, i.unit]),
      total: r.total,
      payment: r.payment,
    }).toEqual(expected);
  });
});
