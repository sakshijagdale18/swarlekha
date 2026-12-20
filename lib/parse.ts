import { parseNumber, toAsciiDigits } from "./numbers";

export type SaleItem = { name: string; qty: number; unit: string; known: boolean };

export type ParsedSale = {
  customer: string | null;
  items: SaleItem[];
  total: number | null;
  payment: "credit" | "paid" | "unknown";
  missing: string[]; // what the app should ask the owner for (items are optional)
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
  onion: ["kanda", "kande", "pyaaz", "pyaj", "onion", "onions", "कांदा", "कांदे", "प्याज"],
  potato: ["aloo", "alu", "batata", "potato", "potatoes", "आलू", "बटाटा"],
  egg: ["anda", "ande", "egg", "eggs", "अंडा", "अंडे"],
  bread: ["bread", "ब्रेड"],
};

const UNIT_ALIASES: Record<string, string> = {
  kilo: "kg", kilos: "kg", kg: "kg", kgs: "kg", kilogram: "kg",
  किलो: "kg", किग्रा: "kg", केजी: "kg",
  gram: "g", grams: "g", gm: "g", ग्राम: "g", ग्रॅम: "g",
  packet: "packet", packets: "packet", pkt: "packet",
  पैकेट: "packet", पॅकेट: "packet", पाकीट: "packet",
  // Chrome often writes "1 litre" as "1 l"
  litre: "l", liter: "l", litres: "l", liters: "l", ltr: "l", lt: "l", lit: "l", l: "l",
  लीटर: "l", लिटर: "l",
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
// "give Vikas two kilo sugar"
const GIVE_WORDS = new Set(["give", "gave", "giving"]);
const NAME_FILLERS = new Set(["is", "name", "naam", "hai", "नाम", "है", "ka", "का", "ahe", "आहे"]);
const SKIP_WORDS = new Set(["of", "ka", "ke", "ki", "चे", "का", "के", "की"]);
const TOTAL_MARKERS = new Set(["total", "टोटल", "kul", "कुल", "ekun", "एकूण", "amount", "bill", "बिल"]);
const CURRENCY = new Set(["rs", "rupaye", "rupaya", "rupees", "rupee", "rupye", "रुपये", "रुपए", "रुपया", "रू"]);
const FILLERS = new Set(["payment", "पेमेंट", "amount", "is", "hai", "he", "है", "आहे", "rs", "rupaye", "rupees", "रुपये"]);
// "उधर" (over there) is what Chrome often writes when the shopkeeper says "udhaar"
const CREDIT_WORDS = new Set(["udhaar", "udhar", "udhari", "udaar", "credit", "khata", "khate",
  "unpaid", "pending", "later", "baaki", "उधार", "उधारी", "उधारीवर", "उधारीत", "उदार", "उधर", "खाता", "खाते",
  "क्रेडिट", "बाकी"]);
const PAID_WORDS = new Set(["cash", "paid", "naghad", "nakad", "nakd", "upi", "gpay",
  "phonepe", "online", "rokh", "rokhi", "rokda", "नकद", "नगद", "रोख", "कैश", "कॅश", "पेड"]);
const PAYMENT_WORDS = new Set(["payment", "पेमेंट", "पेमन्ट", "bhugtan", "भुगतान"]);
// "payment is done", "payment received", "payment kar diya"
const DONE_WORDS = new Set(["done", "completed", "complete", "received", "cleared", "settled",
  "diya", "दिया", "gaya", "गया", "mila", "मिला", "hogaya", "झाले", "झालं"]);
const PAYMENT_FILLERS = new Set(["is", "hai", "mode", "है", "ho", "kar", "हो", "कर"]);
const NEGATIONS = new Set(["not", "no", "nahi", "नहीं", "नाही", "nahin"]);
const STOP_WORDS = new Set(["and", "aur", "और", "व", "आणि", "on", "for", "total",
  "टोटल", "ekun", "एकूण", "kul", "कुल"]);

// ---------- helpers ----------

export function tokenize(input: string): string[] {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(/₹/g, " rs ")
    // Chrome often hears "tea 1" as "T1"; split it back into "tea 1"
    .replace(/\bt(\d+)\b/g, "tea $1")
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
    !GIVE_WORDS.has(w) &&
    !matchesAny(w, CREDIT_WORDS) &&
    !matchesAny(w, PAID_WORDS)
  );
}

function unitOf(word: string | undefined): string | undefined {
  return word !== undefined && Object.hasOwn(UNIT_ALIASES, word) ? UNIT_ALIASES[word] : undefined;
}

// "Anita tai", "Rahul bhai", "Ganesh kaka" are the same customer as "Anita", "Rahul", "Ganesh".
const HONORIFICS = new Set(["tai", "bhai", "bhau", "kaka", "kaki", "dada", "didi", "ji", "saheb",
  "sahab", "madam", "sir", "aunty", "uncle", "mama", "mami",
  "ताई", "भाई", "भाऊ", "काका", "काकी", "दादा", "दीदी", "जी", "साहेब", "साहब"]);

function withoutHonorifics(words: string[]): string[] {
  const kept = words.filter((w) => !HONORIFICS.has(w));
  return kept.length > 0 ? kept : words;
}

function pretty(words: string[]) {
  return words
    .map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

// ---------- parsing steps ----------

// Reads up to two name words starting at `from`; marks them (and everything from `markFrom`) as used.
function takeName(tokens: string[], used: boolean[], markFrom: number, from: number): string | null {
  const name: string[] = [];
  let k = from;
  while (name.length < 2 && isNameWord(tokens, k)) {
    name.push(tokens[k]);
    k++;
  }
  if (!name.length) return null;
  for (let x = markFrom; x < k; x++) used[x] = true;
  return pretty(name);
}

function findCustomer(tokens: string[], used: boolean[]): string | null {
  // "customer Ramesh", "customer name is Ramesh", "ग्राहक रमेश"
  const c = tokens.findIndex((t) => CUSTOMER_WORDS.has(t));
  if (c >= 0) {
    let k = c + 1;
    while (NAME_FILLERS.has(tokens[k])) k++;
    const found = takeName(tokens, used, c, k);
    if (found) return found;
  }
  // "Ramesh ko ...", "Ramesh la ...", "Ramesh is taking ..."
  for (let i = 1; i <= 3 && i < tokens.length; i++) {
    if (!CUSTOMER_MARKERS.has(tokens[i])) continue;
    const name = tokens.slice(0, i);
    if (name.every((_, k) => isNameWord(tokens, k))) {
      let end = i;
      if (tokens[i] === "is" && (tokens[i + 1] === "taking" || tokens[i + 1] === "buying")) end = i + 1;
      for (let k = 0; k <= end; k++) used[k] = true;
      return pretty(withoutHonorifics(name));
    }
  }
  // "... for Ramesh ..."
  const f = tokens.indexOf("for");
  if (f >= 0) {
    const found = takeName(tokens, used, f, f + 1);
    if (found) return found;
  }
  // "sold 2 kilo rice to Mahesh ...", "give Vikas two kilo sugar"
  const t = tokens.findIndex(
    (w, k) => (w === "to" || GIVE_WORDS.has(w)) && isNameWord(tokens, k + 1)
  );
  if (t >= 0) {
    const found = takeName(tokens, used, t, t + 1);
    if (found) return found;
  }
  // Marathi sticks the suffix to the name: "विजयला", "vijayla" (= Vijay la).
  // Only used when nothing above matched and the sentence continues with a quantity or item.
  const first = tokens[0];
  if (first !== undefined && tokens.length > 1) {
    const continues =
      isNumberAt(tokens, 1) || unitOf(tokens[1]) !== undefined || matchItem(tokens, 1) !== undefined;
    for (const [suffix, minBase] of [["ला", 2], ["la", 5]] as const) {
      if (continues && first.endsWith(suffix) && first.length - suffix.length >= minBase) {
        const base = first.slice(0, -suffix.length);
        used[0] = true;
        return pretty([base]);
      }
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
  // 4) "... for 120", "... for rs 120" (not "for 2 kg sugar")
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i] !== "for") continue;
    let j = i + 1;
    if (CURRENCY.has(tokens[j])) j++;
    if (used[j]) continue;
    const n = parseNumber(tokens, j);
    if (n && unitOf(tokens[n.next]) === undefined) return n.value;
  }
  return null;
}

function findPayment(tokens: string[]): ParsedSale["payment"] {
  // "payment is credit", "payment cash", "payment is done", "payment not done"
  for (let i = 0; i < tokens.length; i++) {
    if (!PAYMENT_WORDS.has(tokens[i])) continue;
    let j = i + 1;
    while (PAYMENT_FILLERS.has(tokens[j])) j++;
    let negated = false;
    while (NEGATIONS.has(tokens[j])) {
      negated = !negated;
      j++;
    }
    if (matchesAny(tokens[j], CREDIT_WORDS)) return negated ? "paid" : "credit";
    if (matchesAny(tokens[j], PAID_WORDS) || DONE_WORDS.has(tokens[j])) {
      return negated ? "credit" : "paid";
    }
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
  if (total === null) missing.push("total");
  if (payment === "unknown") missing.push("payment");

  return { customer, items, total, payment, missing };
}