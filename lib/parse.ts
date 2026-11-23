import { parseNumber, toAsciiDigits } from "./numbers";

export type SaleItem = { name: string; qty: number; unit: string; known: boolean };

export type ParsedSale = {
  customer: string | null;
  items: SaleItem[];
  total: number | null;
  payment: "credit" | "paid" | "unknown";
  missing: string[]; // what the app should ask the owner for
};

// ---------- dictionaries (grow these as tests fail) ----------

const ITEM_ALIASES: Record<string, string[]> = {
  sugar: ["cheeni", "chini", "sakhar", "sugar", "shakkar", "चीनी", "साखर", "शक्कर", "शुगर"],
  tea: ["chai patti", "chaha patti", "chai pati", "tea powder", "tea", "chai",
        "चाय पत्ती", "चायपत्ती", "चहा पत्ती", "चहापत्ती", "चाय", "चहा"],
  rice: ["chawal", "chaval", "tandul", "rice", "चावल", "तांदूळ"],
  atta: ["atta", "aata", "wheat flour", "flour", "आटा", "आटे", "पीठ", "गव्हाचे पीठ"],
  oil: ["tel", "tail", "oil", "तेल"],
  dal: ["dal", "daal", "डाळ", "दाल"],
  salt: ["namak", "meeth", "mith", "salt", "नमक", "मीठ"],
  milk: ["doodh", "dudh", "milk", "दूध"],
  soap: ["sabun", "saabun", "soap", "साबुन", "साबण"],
  biscuit: ["biscuit", "biscuits", "बिस्किट"],
};

const UNIT_ALIASES: Record<string, string> = {
  kilo: "kg", kilos: "kg", kg: "kg", kgs: "kg", kilogram: "kg",
  किलो: "kg", किग्रा: "kg", केजी: "kg",
  gram: "g", grams: "g", gm: "g", ग्राम: "g", ग्रॅम: "g",
  packet: "packet", packets: "packet", pkt: "packet",
  पैकेट: "packet", पॅकेट: "packet", पाकीट: "packet",
  litre: "l", liter: "l", litres: "l", liters: "l", ltr: "l", लीटर: "l", लिटर: "l",
  dozen: "dozen", darjan: "dozen", दर्जन: "dozen",
  piece: "piece", pieces: "piece", pcs: "piece", pc: "piece", nag: "piece",
  पीस: "piece", नग: "piece",
};

// "Ramesh ko ...", "Ramesh la ...", "Ramesh ne ...", "Ramesh is taking ..."
const CUSTOMER_MARKERS = new Set([
  "ko", "को", "la", "ला", "ne", "ने", "is", "was", "has", "had", "took", "taking",
  "takes", "bought", "buying", "buys", "wants", "needs",
]);
// "customer Ramesh", "customer name is Ramesh", "ग्राहक रमेश"
const CUSTOMER_WORDS = new Set(["customer", "grahak", "ग्राहक", "कस्टमर", "गिऱ्हाईक"]);
const NAME_FILLERS = new Set(["is", "name", "naam", "hai", "नाम", "है", "ka", "का", "ahe", "आहे"]);
const SKIP_WORDS = new Set(["of", "ka", "ke", "ki", "चे", "का", "के", "की"]);
const TOTAL_MARKERS = new Set(["total", "टोटल", "kul", "कुल", "ekun", "एकूण", "amount", "bill", "बिल"]);
const CURRENCY = new Set(["rs", "rupaye", "rupaya", "rupees", "rupee", "rupye", "रुपये", "रुपए", "रुपया", "रू"]);
const FILLERS = new Set(["is", "hai", "he", "है", "आहे", "rs", "rupaye", "rupees", "रुपये"]);
const CREDIT_WORDS = new Set(["udhaar", "udhar", "udhari", "udaar", "credit", "khata", "khate",
  "unpaid", "pending", "baaki", "उधार", "उधारी", "उधारीवर", "उधारीत", "उदार", "खाता", "खाते",
  "क्रेडिट", "बाकी"]);
const PAID_WORDS = new Set(["cash", "paid", "naghad", "nakad", "nakd", "upi", "gpay",
  "phonepe", "online", "नकद", "नगद", "रोख", "कैश", "कॅश", "पेड"]);
const PAYMENT_WORDS = new Set(["payment", "पेमेंट", "पेमन्ट", "bhugtan", "भुगतान"]);
const NEGATIONS = new Set(["not", "no", "nahi", "नहीं", "नाही", "nahin"]);
const STOP_WORDS = new Set(["and", "aur", "और", "व", "आणि", "on", "for", "total",
  "टोटल", "ekun", "एकूण", "kul", "कुल"]);

// ---------- helpers ----------

export function tokenize(input: string): string[] {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(/₹/g, " rs ")
    .replace(/(\d),(\d)/g, "$1$2")
    .replace(/(\d)(\p{L})/gu, "$1 $2")
    .split(/[^\p{L}\p{M}\p{N}.]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
}

const ITEM_LIST = Object.entries(ITEM_ALIASES)
  .flatMap(([name, aliases]) => aliases.map((a) => ({ name, words: tokenize(a) })))
  .sort((a, b) => b.words.length - a.words.length); // longest phrase wins

function matchItem(tokens: string[], at: number) {
  return ITEM_LIST.find((it) => it.words.every((w, k) => tokens[at + k] === w));
}

function isNumberAt(tokens: string[], at: number) {
  return parseNumber(tokens, at) !== null;
}

function isStop(tokens: string[], at: number) {
  const w = tokens[at];
  return (
    STOP_WORDS.has(w) || CURRENCY.has(w) || CREDIT_WORDS.has(w) ||
    PAID_WORDS.has(w) || isNumberAt(tokens, at)
  );
}

// How many single-letter edits turn a into b (used to forgive small spelling slips).
function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

// Exact match, or one slip for longer Latin words ("kredit", "udhaaar").
function matchesAny(token: string | undefined, words: Set<string>): boolean {
  if (token === undefined) return false;
  if (words.has(token)) return true;
  if (token.length < 5 || !/^[a-z]+$/.test(token)) return false;
  for (const w of words) {
    if (/^[a-z]+$/.test(w) && w.length >= 5 && editDistance(token, w) <= 1) return true;
  }
  return false;
}

function isNameWord(tokens: string[], at: number) {
  const w = tokens[at];
  return (
    w !== undefined &&
    !isStop(tokens, at) &&
    !matchItem(tokens, at) &&
    !unitOf(w) &&
    !TOTAL_MARKERS.has(w) &&
    !PAYMENT_WORDS.has(w) &&
    !CUSTOMER_WORDS.has(w) &&
    !NAME_FILLERS.has(w) &&
    !CUSTOMER_MARKERS.has(w) &&
    !matchesAny(w, CREDIT_WORDS) &&
    !matchesAny(w, PAID_WORDS)
  );
}

function unitOf(word: string | undefined): string | undefined {
  return word !== undefined && Object.hasOwn(UNIT_ALIASES, word) ? UNIT_ALIASES[word] : undefined;
}

function pretty(words: string[]) {
  return words
    .map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

// ---------- parsing steps ----------

function findCustomer(tokens: string[], used: boolean[]): string | null {
  // "customer Ramesh", "customer name is Ramesh", "ग्राहक रमेश"
  const c = tokens.findIndex((t) => CUSTOMER_WORDS.has(t));
  if (c >= 0) {
    let k = c + 1;
    while (NAME_FILLERS.has(tokens[k])) k++;
    const name: string[] = [];
    while (name.length < 2 && isNameWord(tokens, k)) {
      name.push(tokens[k]);
      k++;
    }
    if (name.length) {
      for (let x = c; x < k; x++) used[x] = true;
      return pretty(name);
    }
  }
  // "Ramesh ko ...", "Ramesh la ...", "Ramesh is taking ..."
  for (let i = 1; i <= 3 && i < tokens.length; i++) {
    if (!CUSTOMER_MARKERS.has(tokens[i])) continue;
    const name = tokens.slice(0, i);
    if (name.every((_, k) => isNameWord(tokens, k))) {
      let end = i;
      if (tokens[i] === "is" && (tokens[i + 1] === "taking" || tokens[i + 1] === "buying")) end = i + 1;
      for (let k = 0; k <= end; k++) used[k] = true;
      return pretty(name);
    }
  }
  // "... for Ramesh ..."
  const f = tokens.indexOf("for");
  if (f >= 0) {
    const name: string[] = [];
    let k = f + 1;
    while (name.length < 2 && isNameWord(tokens, k)) {
      name.push(tokens[k]);
      k++;
    }
    if (name.length) {
      for (let x = f; x < k; x++) used[x] = true;
      return pretty(name);
    }
  }
  return null;
}

function findItems(tokens: string[], used: boolean[]): SaleItem[] {
  const items: SaleItem[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (used[i]) { i++; continue; }

    // Pattern 1, item first: "sugar 2 kg", "cheeni do kilo"
    const first = matchItem(tokens, i);
    if (first) {
      let j = i + first.words.length;
      while (SKIP_WORDS.has(tokens[j]) || tokens[j] === "is" || tokens[j] === "hai") j++;
      const q = parseNumber(tokens, j);
      const u = q ? unitOf(tokens[q.next]) : undefined;
      if (q && u) {
        items.push({ name: first.name, qty: q.value, unit: u, known: true });
        for (let k = i; k <= q.next; k++) used[k] = true;
        i = q.next + 1;
        continue;
      }
    }

    // Pattern 2, quantity first: "2 kg sugar", "do kilo cheeni"
    const num = parseNumber(tokens, i);
    const unit = num ? unitOf(tokens[num.next]) : undefined;
    if (!num || !unit) { i++; continue; }

    let j = num.next + 1;
    while (SKIP_WORDS.has(tokens[j])) j++;

    const alias = matchItem(tokens, j);
    let name: string;
    let known: boolean;
    let end: number;
    if (alias) {
      name = alias.name; known = true; end = j + alias.words.length;
    } else if (j < tokens.length && !isStop(tokens, j)) {
      name = tokens[j]; known = false; end = j + 1;
    } else {
      i = num.next + 1;
      continue;
    }
    items.push({ name, qty: num.value, unit, known });
    for (let k = i; k < end; k++) used[k] = true;
    i = end;
  }
  return items;
}

function findTotal(tokens: string[], used: boolean[]): number | null {
  // 1) "total 220", "ekun donshe vees"
  for (let i = 0; i < tokens.length; i++) {
    if (!TOTAL_MARKERS.has(tokens[i])) continue;
    let j = i + 1;
    while (FILLERS.has(tokens[j])) j++;
    if (!used[j]) {
      const n = parseNumber(tokens, j);
      if (n) return n.value;
    }
  }
  // 2) a number followed by rupees: "sava sau rupaye", "220 rs"
  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue;
    const n = parseNumber(tokens, i);
    if (n && CURRENCY.has(tokens[n.next])) return n.value;
  }
  // 3) "rs 220"
  for (let i = 0; i < tokens.length - 1; i++) {
    if (CURRENCY.has(tokens[i]) && !used[i + 1]) {
      const n = parseNumber(tokens, i + 1);
      if (n) return n.value;
    }
  }
  return null;
}

function findPayment(tokens: string[]): ParsedSale["payment"] {
  // "payment is credit", "payment cash": the word right after "payment" decides
  for (let i = 0; i < tokens.length; i++) {
    if (!PAYMENT_WORDS.has(tokens[i])) continue;
    let j = i + 1;
    while (tokens[j] === "is" || tokens[j] === "hai" || tokens[j] === "mode" || tokens[j] === "है") j++;
    if (matchesAny(tokens[j], CREDIT_WORDS)) return "credit";
    if (matchesAny(tokens[j], PAID_WORDS)) return "paid";
  }

  let credit = false;
  let paid = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const negated = NEGATIONS.has(tokens[i - 1]);
    if (matchesAny(t, CREDIT_WORDS)) credit = true;
    else if (matchesAny(t, PAID_WORDS)) {
      if (negated) credit = true; // "not paid" means credit
      else paid = true;
    }
  }
  if (credit && !paid) return "credit";
  if (paid && !credit) return "paid";
  return "unknown";
}

export function parseSale(input: string): ParsedSale {
  const tokens = tokenize(input);
  const used = new Array<boolean>(tokens.length).fill(false);

  const customer = findCustomer(tokens, used);
  const items = findItems(tokens, used);
  const total = findTotal(tokens, used);
  const payment = findPayment(tokens);

  const missing: string[] = [];
  if (!customer) missing.push("customer");
  if (items.length === 0) missing.push("items");
  if (total === null) missing.push("total");
  if (payment === "unknown") missing.push("payment");

  return { customer, items, total, payment, missing };
}
