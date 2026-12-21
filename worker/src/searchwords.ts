// User-sent search words (DECISIONS.md 2026-12-21): after pinning a feeder on My feeder, a visitor
// may send the name their bill or area uses for it. The publish job reads the accepted words
// (GET /v1/search-words, admin token) and adds them as search aliases by fixed rules
// (src/roshni/searchwords.py); nobody reviews them by hand.
//
//   POST /v1/search-word  {feeder, word, turnstile?} -> accepted | duplicate | rejected | capped
//   GET  /v1/search-words (Authorization: Bearer <admin>) -> the kept words and daily counts
//
// A word is 2-40 characters of letters, spaces and periods: no digits, so no reference, phone or
// house numbers, and words that mark a person or an address ("Mr", "house", "son of") are
// refused. Nothing about the sender is kept: a word is stored as {date, feeder, word} only. The
// daily cap counts a visitor by the day's HMAC id (quota.ts), under a key deleted the next day.
import { type Store, pktDay } from "./quota";

export const WORD_MIN = 2;
export const WORD_MAX = 40;
export const KEEP_DAYS = 365;
export const COUNT_DAYS = 30;
export const VISITOR_PER_DAY = 5;
export const SITE_PER_DAY = 200;

export type Rejection = "length" | "characters" | "personal" | "feeder" | "challenge" | "visitor_day" | "site_day";
export type StoredWord = { date: string; feeder: string; word: string };
export type WordDay = { date: string; received: number; accepted: number; duplicate: number; rejected: Partial<Record<Rejection, number>> };
export type Outcome = { status: "accepted" | "duplicate" } | { status: "capped"; reason: "visitor_day" | "site_day" };

/** The publish job's normal form (web/src/lib/search.ts): case, periods and spaces ignored. */
export const wordKey = (w: string) => w.toLowerCase().replace(/[.\s]+/g, "");

// Whole words that mark a person or an address. Checked after periods are dropped, so "Mr." and
// "Mr" are the same. Urdu: house, street, son of, daughter of, wife of, Muhammad, Syed, number,
// phone, name.
const PERSONAL = new Set([
  "mr", "mrs", "ms", "miss", "mister", "madam", "sir", "dr", "sahib", "sahab", "saheb", "sb",
  "bibi", "begum", "muhammad", "mohammad", "muhammed", "mohammed", "mohd", "syed", "sayed",
  "sayyid", "son", "daughter", "wife", "husband", "father", "mother",
  "house", "home", "plot", "flat", "apartment", "apt", "street", "floor", "phone", "mobile",
  "cell", "email", "account", "reference", "ref", "consumer", "meter", "number", "name", "my",
  "مکان", "گھر", "گلی", "ولد", "بنت", "زوجہ", "محمد", "سید", "نمبر", "فون", "نام",
]);

/** The word as stored (spaces collapsed), or why it is refused. */
export function checkWord(raw: unknown): { ok: true; word: string } | { ok: false; reason: Rejection } {
  const word = typeof raw === "string" ? raw.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  if ([...word].length < WORD_MIN || [...word].length > WORD_MAX) return { ok: false, reason: "length" };
  if (!/^[\p{L}\p{M} .]+$/u.test(word) || (word.match(/\p{L}/gu) ?? []).length < WORD_MIN)
    return { ok: false, reason: "characters" };
  const tokens = word.toLowerCase().replace(/\./g, " ").split(" ").filter(Boolean);
  if (tokens.some((t) => PERSONAL.has(t))) return { ok: false, reason: "personal" };
  return { ok: true, word };
}

/** Feeder ids look like "iesco:rawalpindi:090001" or "ke:Abc-1"; existence is checked apart. */
export const feederShape = (id: unknown): id is string =>
  typeof id === "string" && /^[a-z]{2,5}:[A-Za-z0-9_.:() -]{1,60}$/.test(id);

async function sha(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class SearchWords {
  constructor(private store: Store) {}

  private async day(now: number, change: (d: WordDay) => void) {
    const date = pktDay(now);
    const d = (await this.store.get<WordDay>(`wd:${date}`)) ?? { date, received: 0, accepted: 0, duplicate: 0, rejected: {} };
    change(d);
    await this.store.put(`wd:${date}`, d);
  }

  /** A refused submission: counted, nothing else kept. */
  reject(reason: Rejection, now: number) {
    return this.day(now, (d) => {
      d.received++;
      d.rejected[reason] = (d.rejected[reason] ?? 0) + 1;
    });
  }

  /** Keep a checked word under the caps; the same visitor, feeder and word count once a day. */
  async submit(visitor: string, feeder: string, word: string, now: number): Promise<Outcome> {
    const date = pktDay(now);
    const site = (await this.store.get<number>(`ws:${date}`)) ?? 0;
    const mine = (await this.store.get<number>(`wv:${date}:${visitor}`)) ?? 0;
    const capped = mine >= VISITOR_PER_DAY ? "visitor_day" : site >= SITE_PER_DAY ? "site_day" : null;
    if (capped) {
      await this.reject(capped, now);
      return { status: "capped", reason: capped };
    }
    const key = `w:${date}:${await sha(`${visitor}|${feeder}|${wordKey(word)}`)}`;
    if (await this.store.get(key)) {
      await this.day(now, (d) => {
        d.received++;
        d.duplicate++;
      });
      return { status: "duplicate" };
    }
    await this.store.put(key, { date, feeder, word } satisfies StoredWord);
    await this.store.put(`ws:${date}`, site + 1);
    await this.store.put(`wv:${date}:${visitor}`, mine + 1);
    await this.day(now, (d) => {
      d.received++;
      d.accepted++;
    });
    return { status: "accepted" };
  }

  /** Every kept word (oldest first) and the daily counts of the last COUNT_DAYS days. */
  async list(now: number): Promise<{ words: StoredWord[]; days: WordDay[] }> {
    const words = [...(await this.store.list<StoredWord>({ prefix: "w:" })).values()].sort((a, b) => a.date.localeCompare(b.date));
    const oldest = pktDay(now - (COUNT_DAYS - 1) * 86_400_000);
    const days = [...(await this.store.list<WordDay>({ prefix: "wd:" })).values()]
      .filter((d) => d.date >= oldest)
      .sort((a, b) => a.date.localeCompare(b.date));
    return { words, days };
  }

  /** Drop caps of past days, counts older than COUNT_DAYS and words older than KEEP_DAYS. */
  async sweep(now: number): Promise<number> {
    const today = pktDay(now);
    const countFrom = pktDay(now - (COUNT_DAYS - 1) * 86_400_000);
    const keepFrom = pktDay(now - (KEEP_DAYS - 1) * 86_400_000);
    let n = 0;
    for (const [prefix, from] of [["ws:", today], ["wv:", today], ["wd:", countFrom], ["w:", keepFrom]] as const) {
      for (const key of (await this.store.list({ prefix })).keys()) {
        if (key.slice(prefix.length, prefix.length + 10) < from) n += Number(await this.store.delete(key));
      }
    }
    return n;
  }
}

/** What the handler needs from the Durable Object (time is the object's own clock). */
export interface WordsApi {
  rejectWord(reason: Rejection): Promise<void>;
  submitWord(visitor: string, feeder: string, word: string): Promise<Outcome>;
  searchWords(): Promise<{ words: StoredWord[]; days: WordDay[] }>;
}

const MESSAGES: Record<Rejection, string> = {
  length: `Send ${WORD_MIN} to ${WORD_MAX} characters.`,
  characters: "Use letters, spaces and periods only (no numbers).",
  personal: "That looks like a person's name or an address; send only the feeder's or area's name.",
  feeder: "That feeder is not on Roshni.",
  challenge: "The browser check did not pass; please send again.",
  visitor_day: "You have sent enough words for today.",
  site_day: "Roshni has taken enough words for today; please try tomorrow.",
};

export type WordDeps = {
  words: WordsApi;
  visitor: string;
  verifyHuman?: (token: string) => Promise<boolean>;
  feederExists: (id: string) => Promise<boolean>;
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

/** POST /v1/search-word with a parsed body. */
export async function submitSearchWord(body: Record<string, unknown>, deps: WordDeps): Promise<Response> {
  const refuse = async (reason: Rejection, status = 400) => {
    await deps.words.rejectWord(reason);
    return json(status, { status: reason === "visitor_day" || reason === "site_day" ? "capped" : "rejected", reason, message: MESSAGES[reason] });
  };
  const checked = checkWord(body.word);
  if (!checked.ok) return refuse(checked.reason);
  if (!feederShape(body.feeder)) return refuse("feeder");
  if (deps.verifyHuman) {
    const token = typeof body.turnstile === "string" ? body.turnstile.slice(0, 2048) : "";
    if (!token || !(await deps.verifyHuman(token))) return refuse("challenge", 403);
  }
  if (!(await deps.feederExists(body.feeder))) return refuse("feeder");
  const out = await deps.words.submitWord(deps.visitor, body.feeder, checked.word);
  if (out.status === "capped") return json(429, { status: "capped", reason: out.reason, message: MESSAGES[out.reason] });
  return json(200, { status: out.status, word: checked.word });
}

/** A feeder exists when the site has its page (a HEAD request; cached per isolate). */
export function siteFeederCheck(siteUrl: string, fetcher: typeof fetch = fetch) {
  const seen = new Map<string, boolean>();
  return async (id: string): Promise<boolean> => {
    if (seen.has(id)) return seen.get(id)!;
    const slug = id.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    try {
      const r = await fetcher(`${siteUrl.replace(/\/+$/, "")}/en/feeder/${slug}/`, { method: "HEAD", headers: { "User-Agent": "roshni-ask-worker" } });
      if (r.status === 200 || r.status === 404) seen.set(id, r.status === 200);
      return r.status === 200;
    } catch {
      return false;
    }
  };
}
