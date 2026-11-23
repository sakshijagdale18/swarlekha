// Turns spoken numbers (English, Hindi, Marathi; Latin or Devanagari) into values.
// The Hindi/Marathi list is a STARTER SET. Add words here when a test fails.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

export function toAsciiDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
}

const UNIT_WORDS: Record<string, number> = {
  // English
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
  // Hindi / Marathi, Latin letters
  ek: 1, do: 2, don: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
  pach: 5, chhe: 6, chha: 6, saha: 6, saat: 7, aath: 8, nau: 9, nav: 9,
  das: 10, daha: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19,
  bees: 20, vees: 20, tees: 30, chalis: 40, pachas: 50, pannas: 50,
  saath: 60, sattar: 70, assi: 80, nabbe: 90,
  // Devanagari
  एक: 1, दो: 2, दोन: 2, तीन: 3, चार: 4, पाँच: 5, पांच: 5, पाच: 5,
  छह: 6, छे: 6, सहा: 6, सात: 7, आठ: 8, नौ: 9, नऊ: 9, दस: 10, दहा: 10,
  ग्यारह: 11, बारह: 12, पंद्रह: 15, बीस: 20, वीस: 20, तीस: 30,
  चालीस: 40, चाळीस: 40, पचास: 50, पन्नास: 50, साठ: 60, सत्तर: 70,
  अस्सी: 80, नब्बे: 90,
};

// Marathi joins number and "hundred" into one word: donshe = 200.
const FUSED_HUNDREDS: Record<string, number> = {
  donshe: 200, teenshe: 300, charshe: 400, pachshe: 500, sahashe: 600,
  satshe: 700, aathshe: 800, navshe: 900,
  दोनशे: 200, तीनशे: 300, चारशे: 400, पाचशे: 500, सहाशे: 600,
  सातशे: 700, आठशे: 800, नऊशे: 900,
};

const SCALE_WORDS: Record<string, number> = {
  sau: 100, hundred: 100, she: 100, सौ: 100, शे: 100, शंभर: 100,
  hazaar: 1000, hazar: 1000, thousand: 1000, हजार: 1000, हज़ार: 1000,
};

// sava = 1.25, dedh = 1.5, dhai = 2.5 ("sava sau" = 125, "dedh kilo" = 1.5)
const FRACTION_WORDS: Record<string, number> = {
  sava: 1.25, सवा: 1.25, dedh: 1.5, डेढ़: 1.5, डेढ: 1.5, दीड: 1.5,
  dhai: 2.5, dhaai: 2.5, adhai: 2.5, ढाई: 2.5, अडीच: 2.5,
};

// saade teen = 3.5
const HALF_PREFIX = new Set(["saade", "sade", "saadhe", "साढ़े", "साढे", "साडे"]);

export type NumberMatch = { value: number; next: number };

function has(map: Record<string, number>, key: string | undefined): key is string {
  return key !== undefined && Object.hasOwn(map, key);
}

function parseWords(tokens: string[], start: number): NumberMatch | null {
  let total = 0;
  let current = 0;
  let lastUnit = -1;
  let consumed = false;
  let i = start;

  while (i < tokens.length) {
    const w = tokens[i];
    if (has(UNIT_WORDS, w)) {
      const v = UNIT_WORDS[w];
      const allowed = lastUnit === -1 || (lastUnit >= 20 && lastUnit % 10 === 0 && v < 10);
      if (!allowed) break;
      current += v;
      lastUnit = v;
    } else if (has(FUSED_HUNDREDS, w)) {
      if (current >= 100) break;
      current += FUSED_HUNDREDS[w];
      lastUnit = -1;
    } else if (has(SCALE_WORDS, w)) {
      const s = SCALE_WORDS[w];
      if (s === 100) {
        if (current >= 100) break;
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * 1000;
        current = 0;
      }
      lastUnit = -1;
    } else {
      break;
    }
    consumed = true;
    i++;
  }
  return consumed ? { value: total + current, next: i } : null;
}

export function parseNumber(tokens: string[], start: number): NumberMatch | null {
  const t = tokens[start];
  if (t === undefined) return null;

  // 1) digits: "220", "2.5", optionally followed by "sau"/"hazaar"
  if (/^\d+(\.\d+)?$/.test(t)) {
    let value = Number(t);
    let next = start + 1;
    if (has(SCALE_WORDS, tokens[next])) {
      value *= SCALE_WORDS[tokens[next]];
      next++;
    }
    return { value, next };
  }

  // 2) sava / dedh / dhai / saade X
  let mult: number | null = null;
  let i = start;
  if (has(FRACTION_WORDS, t)) {
    mult = FRACTION_WORDS[t];
    i = start + 1;
  } else if (HALF_PREFIX.has(t)) {
    const n = tokens[start + 1];
    if (has(UNIT_WORDS, n) && UNIT_WORDS[n] < 100) {
      mult = UNIT_WORDS[n] + 0.5;
      i = start + 2;
    }
  }
  if (mult !== null) {
    if (has(SCALE_WORDS, tokens[i])) {
      return { value: mult * SCALE_WORDS[tokens[i]], next: i + 1 };
    }
    return { value: mult, next: i };
  }

  // 3) plain number words
  return parseWords(tokens, start);
}
