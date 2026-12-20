import type { ParsedSale, SaleItem } from "./parse";

// What the Python AI service returns (see main.py, class Bill).
export type AiBill = {
  customer: string | null;
  items: { name: string; quantity: number | null; unit: string | null; price: number | null }[];
  total: number | null;
  payment: "paid" | "credit" | null;
  missing: string[];
  warnings: string[];
};

export type HybridResult = {
  sale: ParsedSale;
  aiFilled: string[]; // which fields the AI supplied, so the owner can double-check them
  warnings: string[];
};

// Items are optional ("200 ka saman" is a valid sale), so the AI is not called just for them.
const AI_FIELDS = ["customer", "total", "payment"];

// The AI is called only when the free, instant rule-based parser could not find one of these.
export function needsAi(sale: ParsedSale): boolean {
  return sale.missing.some((m) => AI_FIELDS.includes(m));
}

// Calls our own server route, which checks the login and calls the Python service.
// Never throws: if anything goes wrong we return null and the app keeps the rule-based result.
export async function askAi(
  transcript: string,
  language: string,
  accessToken: string | null
): Promise<AiBill | null> {
  if (!accessToken) return null; // not logged in, so the server would refuse anyway
  try {
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ transcript, language }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    return (await res.json()) as AiBill;
  } catch {
    return null;
  }
}

// Rule-based values always win. The AI only fills what is still empty.
export function mergeSale(rules: ParsedSale, ai: AiBill): HybridResult {
  const aiFilled: string[] = [];

  let customer = rules.customer;
  if (!customer && typeof ai.customer === "string" && ai.customer.trim()) {
    customer = ai.customer.trim();
    aiFilled.push("customer");
  }

  let total = rules.total;
  if (total === null && typeof ai.total === "number" && Number.isFinite(ai.total) && ai.total > 0) {
    total = ai.total;
    aiFilled.push("total");
  }

  let payment: ParsedSale["payment"] = rules.payment;
  if (payment === "unknown" && (ai.payment === "paid" || ai.payment === "credit")) {
    payment = ai.payment;
    aiFilled.push("payment");
  }

  // Only accept AI items that have a real spoken quantity. A vague word like "saman" is not an item.
  let items: SaleItem[] = rules.items;
  if (items.length === 0 && Array.isArray(ai.items)) {
    items = ai.items
      .filter(
        (i) =>
          i &&
          typeof i.name === "string" &&
          i.name.trim() &&
          typeof i.quantity === "number" &&
          i.quantity > 0
      )
      .map((i) => ({
        name: i.name.trim().toLowerCase(),
        qty: i.quantity as number,
        unit: i.unit?.trim() || "piece",
        known: false,
      }));
    if (items.length > 0) aiFilled.push("items");
  }

  const missing: string[] = [];
  if (!customer) missing.push("customer");
  if (total === null) missing.push("total");
  if (payment === "unknown") missing.push("payment");

  return {
    sale: { customer, items, total, payment, missing },
    aiFilled,
    warnings: Array.isArray(ai.warnings) ? ai.warnings : [],
  };
}