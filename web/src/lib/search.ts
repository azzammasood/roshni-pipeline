// Feeder search for people who do not know the printed name (DECISIONS.md 2026-12-28). Tried in
// order, and a looser step runs only when the stricter ones found nothing:
//   1. the text as typed: case, punctuation, spacing, word order and sector style ("G10", "g-10")
//      do not matter; everyday short forms and common Urdu words are understood;
//   2. the same without the city's name ("korang town islamabad");
//   3. the same sounds spelled another way ("Bhara Kahu" finds "BHARAKHAU").
// It only decides which feeders are listed; each is always shown under its official name.

/** Another spelling -> the one compared. Applied to both sides, beside the text as printed. */
const SPELLINGS: Record<string, string> = {
  mkz: "markaz", sq: "square", univeristy: "university", universty: "university", dhoke: "dhok",
  layari: "lyari", tramri: "taramri", sowan: "soan", satelite: "satellite", centre: "center", bazaar: "bazar",
  flate: "flat", flates: "flats", rd: "road", mohallha: "mohalla", defense: "defence",
  keamari: "kemari", kiamari: "kemari", maripur: "mauripur", margala: "margalla",
  jauhar: "johar", muhammed: "muhammad", mohammad: "muhammad", mohammed: "muhammad",
}; // prettier-ignore

/** Typed only: short forms and names of whole areas -> the words the feeder data uses. */
const PHRASES: [RegExp, string][] = [
  [/\bgulistan e johar\b/g, "johar"],
  [/\bjacobs? lines?\b/g, "jacobline"],
  [/\bgulshan e iqbal\b/g, "ibc gulshan"],
  [/\bfederal b area\b/g, "fb area"],
  [/\b(isb|ibd|isloo)\b/g, "islamabad"],
  [/\b(rwp|pindi)\b/g, "rawalpindi"],
  [/\bkhi\b/g, "karachi"],
  [/\bph\b/g, "phase"],
];

// Urdu words people type for places -> the Latin spelling the feeder data uses.
const URDU: Record<string, string> = {
  "ٹاؤن": "town", "ٹاون": "town", "کالونی": "colony", "مرکز": "markaz", "سیکٹر": "sector",
  "روڈ": "road", "چوک": "chowk", "مارکیٹ": "market", "بازار": "bazar", "گارڈن": "garden",
  "پارک": "park", "بلاک": "block", "مسجد": "masjid", "ہسپتال": "hospital", "ڈھوک": "dhok",
  "سٹی": "city", "شہر": "city", "نیو": "new", "گوٹھ": "goth", "باغ": "bagh", "کوٹ": "kot",
  "آباد": "abad", "اسلام": "islam", "اسلام‌آباد": "islamabad", "راولپنڈی": "rawalpindi",
  "پنڈی": "rawalpindi", "کراچی": "karachi", "اٹک": "attock", "جہلم": "jhelum", "چکوال": "chakwal",
  "مری": "murree", "کورنگ": "korang", "کورنگی": "korangi", "لانڈھی": "landhi", "ملیر": "malir",
  "لیاری": "lyari", "کلفٹن": "clifton", "گلشن": "gulshan", "گلستان": "gulistan", "جوہر": "johar",
  "ناظم": "nazim", "ناظم‌آباد": "nazimabad", "لیاقت": "liaqat", "صدر": "saddar", "بلدیہ": "baldia",
  "اورنگی": "orangi", "سرجانی": "surjani", "گڈاپ": "gadap", "ڈیفنس": "defence", "گلبرگ": "gulberg",
  "گولڑہ": "golra", "روات": "rawat", "کہوٹہ": "kahuta", "سواں": "soan", "بحریہ": "bahria",
  "غوری": "ghori", "بنی": "bani", "گالا": "gala", "گالہ": "gala", "بھارہ": "bhara", "کہو": "kahu",
  "ترامڑی": "tramri", "چکلالہ": "chaklala", "صادق": "sadiq", "فیض": "faiz", "اڈیالہ": "adyala",
  "آبپارہ": "aabpara", "میلوڈی": "melody", "ستارہ": "sitara", "ایوب": "ayub", "فیصل": "faisal",
  "جناح": "jinnah", "سپر": "super", "کمپنی": "company", "یونیورسٹی": "university", "ریلوے": "railway",
  "کینٹ": "cantt", "کھنہ": "khanna", "کورال": "koral", "پشاور": "peshawar", "موڑ": "mor",
  "میڈیا": "media", "ریور": "river", "ماڈل": "model", "عسکری": "askari", "گوجر": "gujar", "خان": "khan",
  "شمالی": "north", "نارتھ": "north", "اقبال": "iqbal", "شاہ": "shah", "علی": "ali", "پور": "pur",
}; // prettier-ignore

const CITY = /\b(islamabad|rawalpindi|karachi|pakistan)\b/g;
const FILLER = /\b(feeder|sector|near|area of)\b/g;
const squeeze = (s: string) => s.replace(/\s+/g, " ").trim();

/** Lower case, periods and quotes dropped, other marks as spaces, sectors as one word (g10 4). */
export const searchText = (s: string): string =>
  squeeze(
    s
      .normalize("NFC")
      .toLowerCase()
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[.'’`\u064b-\u0652]/g, "")
      .replace(/[^\p{L}\p{M}\p{N}\u200c]+/gu, " ")
      .replace(/[\u0600-\u06ff\u200c]+/g, (w) => URDU[w] ?? w)
      .replace(/(^| )([a-z]) (?=\d{1,2}( |$))/g, "$1$2"),
  );

const respell = (s: string) =>
  s
    .split(" ")
    .map((w) => (Object.hasOwn(SPELLINGS, w) ? SPELLINGS[w] : w))
    .join(" ");

/** The consonants a word is heard by: "bharakhau", "bhara kahu" and "barakahu" are all "brk". */
const sound = (s: string) =>
  s
    .replace(/ /g, "")
    .replace(/ph/g, "f")
    .replace(/q/g, "k")
    .replace(/z/g, "s")
    .replace(/^[aeiou]+/, "a")
    .replace(/(?<=.)[aeiouhwvy]/g, "")
    .replace(/([a-z])\1+/g, "$1");

/** The query as one phrase, from the start of a word: "orangi town" is not in "korangi town". */
const phrase = (h: Hay, q: string) => h.forms.some((f) => ` ${f}`.includes(` ${q}`));
const inside = (h: Hay, q: string) => h.forms.some((f) => f.includes(q));

type Hay = { forms: string[]; words: Set<string>; starts: string[]; sounds?: Set<string> };
const cache = new Map<string, Hay>();
function hay(text: string): Hay {
  const known = cache.get(text);
  if (known) return known;
  const raw = searchText(text);
  const forms = [...new Set([raw, respell(raw)])];
  const starts = forms.flatMap((f) => {
    const w = f.split(" ");
    return w.map((_, i) => w.slice(i).join(""));
  });
  const h: Hay = { forms, words: new Set(forms.flatMap((f) => f.split(" "))), starts };
  if (cache.size > 20_000) cache.clear();
  cache.set(text, h);
  return h;
}

function direct(h: Hay, q: string): boolean {
  if (phrase(h, q)) return true;
  const joined = q.replace(/ /g, "");
  if (joined.length >= 4 && h.starts.some((s) => s.startsWith(joined))) return true;
  // Every word, in any order; the last may still be half typed when it has 3 letters or more.
  const words = q.split(" ");
  return (
    words.length > 1 &&
    words.every(
      (w, i) =>
        h.words.has(w) ||
        (i === words.length - 1 && w.length > 2 && [...h.words].some((x) => x.startsWith(w))),
    )
  );
}

function sounds(h: Hay): Set<string> {
  if (h.sounds) return h.sounds;
  const out = new Set<string>();
  for (const f of h.forms) {
    const w = f.split(" ");
    for (let i = 0; i < w.length; i++)
      for (let n = 1; n <= 3 && i + n <= w.length; n++) out.add(sound(w.slice(i, i + n).join("")));
  }
  return (h.sounds = out);
}

const typed = (query: string): string[] => {
  const raw = searchText(query);
  const phrased = PHRASES.reduce((s, [from, to]) => s.replace(from, to), respell(raw));
  const bare = squeeze(phrased.replace(FILLER, " "));
  return [...new Set([raw, phrased, bare || phrased])];
};

export const matchesSearch = (haystack: string, query: string): boolean => {
  if (!searchText(query)) return true;
  const h = hay(haystack);
  return typed(query).some((q) => direct(h, q) || inside(h, q));
};

/** The items the query finds, by the first step that finds any (`bySound: false` skips step 3). */
export function searchItems<T>(
  items: readonly T[],
  text: (item: T) => string,
  query: string,
  bySound = true,
): T[] {
  if (!searchText(query)) return [...items];
  const forms = typed(query);
  const hays = items.map((i) => hay(text(i)));
  const pick = (test: (h: Hay) => boolean) => items.filter((_, i) => test(hays[i]));
  const whole = pick((h) => forms.some((q) => phrase(h, q)));
  if (whole.length) return whole;
  const exact = pick((h) => forms.some((q) => direct(h, q)));
  if (exact.length) return exact;
  const partial = pick((h) => forms.some((q) => inside(h, q)));
  if (partial.length) return partial;
  const place = squeeze(forms[forms.length - 1].replace(CITY, " "));
  if (!place) return [];
  const noCity = pick((h) => direct(h, place));
  if (noCity.length || !bySound) return noCity;
  const s = sound(place);
  return /^[a-z0-9]{3,}$/.test(s) ? pick((h) => sounds(h).has(s)) : [];
}
