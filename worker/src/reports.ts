// Crowd outage reports (owner, 2026-12-21; docs/crowd-reports.md). People press Power off,
// Power back or Low or unstable voltage on a feeder page. What is stored, and nothing else:
//
//   m:<UTC minute>   [feeder_id, kind][]   the reports of that minute (kept keep_reports_days)
//   c:<PKT day>      daily counts per feeder and kind, rejected reports per reason
//   p:<hash>         when hash(person, feeder) last reported (deleted after per_person_feeder_min)
//   site             reports accepted in the current minute (the site-wide safety cap)
//
// A person is the daily, salted HMAC of the IP address (quota.ts visitorId); only a one-way hash
// of (person, feeder) is kept, never next to a report, and only for the rate-limit window.
// Reports are what people said: not measurements, not confirmations. Every rule here is code
// (config/crowd.yml, bundled as crowd.json), no model.
import rules from "./crowd.json";
import { type Store, pktDay } from "./quota";

export const RULES = rules;
export type Rules = typeof rules;
export const KINDS = ["off", "back", "low"] as const;
export type Kind = (typeof KINDS)[number];
export const REJECT_REASONS = [
  "bad_request", // not JSON, or fields missing
  "bad_kind", // not off, back or low
  "unknown_feeder", // no such feeder on the site
  "no_check", // Turnstile token missing
  "failed_check", // Turnstile said no
  "too_soon", // same person, same feeder, within per_person_feeder_min
  "site_busy", // site-wide cap for this minute
  "unavailable", // feeder list could not be loaded
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export type FeederMeta = { city: string; area: string };
export type FeederIndex = Map<string, FeederMeta>;
export type Report = { feeder: string; kind: Kind; minute: number };
type Counts = [number, number, number]; // off, back, low
export type DayCounts = { feeders: Record<string, Counts>; rejected: Partial<Record<RejectReason, number>> };
export type Headline = { outlet: string; title: string; link: string; published_at: string | null; first_seen_at?: string | null };

const MIN = 60_000;
const DAY = 86_400_000;
const minuteKey = (t: number) => new Date(t).toISOString().slice(0, 16); // 2026-12-21T09:41
const iso = (t: number) => new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
export const floorMinute = (t: number) => Math.floor(t / MIN) * MIN;

export function isKind(k: unknown): k is Kind {
  return typeof k === "string" && (KINDS as readonly string[]).includes(k);
}

/** A feeder id as the site prints it (iesco:<circle>:<code> or ke:<code>); anything else is junk. */
export const FEEDER_ID = /^(iesco:[a-z_]{1,30}:\d{6}|ke:[A-Za-z0-9_-]{1,64})$/;

export class Reports {
  constructor(
    private store: Store,
    private r: Rules = RULES,
  ) {}

  private async day(now: number): Promise<[string, DayCounts]> {
    const k = `c:${pktDay(now)}`;
    return [k, (await this.store.get<DayCounts>(k)) ?? { feeders: {}, rejected: {} }];
  }

  async reject(reason: RejectReason, now: number): Promise<void> {
    const [k, d] = await this.day(now);
    d.rejected[reason] = (d.rejected[reason] ?? 0) + 1;
    await this.store.put(k, d);
  }

  /** Store one report if the person may report on this feeder now and the site is under its cap. */
  async submit(feeder: string, kind: Kind, personFeeder: string, now: number): Promise<{ ok: true } | { ok: false; reason: RejectReason; retry_after_s: number }> {
    const wait = this.r.per_person_feeder_min * MIN;
    const last = await this.store.get<number>(`p:${personFeeder}`);
    if (last !== undefined && now - last < wait) {
      await this.reject("too_soon", now);
      return { ok: false, reason: "too_soon", retry_after_s: Math.ceil((wait - (now - last)) / 1000) };
    }
    const minute = floorMinute(now);
    const site = (await this.store.get<{ minute: number; n: number }>("site")) ?? { minute, n: 0 };
    const n = site.minute === minute ? site.n : 0;
    if (n >= this.r.site_per_minute) {
      await this.reject("site_busy", now);
      return { ok: false, reason: "site_busy", retry_after_s: Math.ceil((minute + MIN - now) / 1000) };
    }
    await this.store.put("site", { minute, n: n + 1 });
    await this.store.put(`p:${personFeeder}`, now);
    const mk = `m:${minuteKey(now)}`;
    const list = (await this.store.get<[string, Kind][]>(mk)) ?? [];
    list.push([feeder, kind]);
    await this.store.put(mk, list);
    const [ck, d] = await this.day(now);
    const c = d.feeders[feeder] ?? [0, 0, 0];
    c[KINDS.indexOf(kind)]++;
    d.feeders[feeder] = c;
    await this.store.put(ck, d);
    return { ok: true };
  }

  /** Reports from `since` (ms) to now, oldest first. */
  async since(since: number, now: number): Promise<Report[]> {
    const out: Report[] = [];
    const from = minuteKey(since);
    for (let d = Math.floor(since / DAY) * DAY; d <= now; d += DAY) {
      const prefix = `m:${new Date(d).toISOString().slice(0, 10)}T`;
      for (const [k, list] of await this.store.list<[string, Kind][]>({ prefix })) {
        const key = k.slice(2);
        if (key < from) continue;
        const minute = Date.parse(`${key}:00Z`);
        for (const [feeder, kind] of list) out.push({ feeder, kind, minute });
      }
    }
    return out.sort((a, b) => a.minute - b.minute);
  }

  /** Counts for one feeder in the last unscheduled_window_min minutes. */
  async live(feeder: string, now: number) {
    const win = this.r.unscheduled_window_min;
    const recent = (await this.since(now - win * MIN, now)).filter((x) => x.feeder === feeder);
    const count = (k: Kind) => recent.filter((x) => x.kind === k).length;
    const last = (k: Kind) => {
      const t = recent.filter((x) => x.kind === k).at(-1)?.minute;
      return t === undefined ? null : iso(t);
    };
    return {
      feeder,
      window_min: win,
      threshold: this.r.unscheduled_threshold,
      off: count("off"),
      back: count("back"),
      low: count("low"),
      last_off: last("off"),
      last_back: last("back"),
    };
  }

  /** Daily counts (Pakistan days), oldest first, for the publish job and /health/. */
  async daily(): Promise<(DayCounts & { date: string })[]> {
    const all = await this.store.list<DayCounts>({ prefix: "c:" });
    return [...all].map(([k, d]) => ({ date: k.slice(2), ...d })).sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Drop expired raw reports, daily counts and rate-limit hashes. */
  async sweep(now: number): Promise<number> {
    let n = 0;
    const oldestMinute = minuteKey(now - this.r.keep_reports_days * DAY);
    for (const k of (await this.store.list({ prefix: "m:" })).keys()) if (k.slice(2) < oldestMinute) n += Number(await this.store.delete(k));
    const oldestDay = pktDay(now - (this.r.keep_daily_days - 1) * DAY);
    for (const k of (await this.store.list({ prefix: "c:" })).keys()) if (k.slice(2) < oldestDay) n += Number(await this.store.delete(k));
    const wait = this.r.per_person_feeder_min * MIN;
    for (const [k, t] of await this.store.list<number>({ prefix: "p:" })) if (now - t >= wait) n += Number(await this.store.delete(k));
    return n;
  }
}

export type AreaRow = {
  city: string;
  area: string;
  feeders: number; // feeders in this area with any report in the event's span
  off: number;
  back: number;
  low: number;
  first_off: string | null;
  first_back: string | null; // first Power back after this area's first Power off
};
export type MinuteRow = { minute: string; off: number; back: number; low: number };
export type CrowdEvent = {
  id: string;
  start: string; // first Power off report of the event
  last_off: string;
  ongoing: boolean;
  feeders: number; // distinct feeders with Power off reports
  reports: number; // Power off reports
  cities: { city: string; feeders: number }[];
  timeline: MinuteRow[]; // minutes with any report from the event's cities, first to last
  areas: AreaRow[]; // by first Power off, earliest first
  news: Headline[]; // second signal: collected headlines with an outage word near the start
};

/**
 * Possible large-scale outages: clusters of Power off reports (gaps of at most gap_min minutes)
 * in which some window_min-minute window has at least min_feeders feeders in at least min_cities
 * cities with min_feeders_per_city each. Newest first. Describes reports only; no cause.
 */
export function findEvents(reports: Report[], index: FeederIndex, now: number, headlines: Headline[] = [], r: Rules = RULES): CrowdEvent[] {
  const b = r.big_outage;
  const known = reports.filter((x) => index.has(x.feeder));
  const offs = known.filter((x) => x.kind === "off");
  const clusters: Report[][] = [];
  for (const x of offs) {
    const c = clusters.at(-1);
    if (c && x.minute - c.at(-1)!.minute <= b.gap_min * MIN) c.push(x);
    else clusters.push([x]);
  }
  const events: CrowdEvent[] = [];
  for (const c of clusters) {
    if (!qualifies(c, index, r)) continue;
    const start = c[0].minute;
    const lastOff = c.at(-1)!.minute;
    const end = Math.min(now, lastOff + b.timeline_after_min * MIN);
    const byCity = new Map<string, Set<string>>();
    for (const x of c) {
      const city = index.get(x.feeder)!.city;
      byCity.set(city, (byCity.get(city) ?? new Set()).add(x.feeder));
    }
    const span = known.filter((x) => x.minute >= start && x.minute <= end && byCity.has(index.get(x.feeder)!.city));
    events.push({
      id: minuteKey(start),
      start: iso(start),
      last_off: iso(lastOff),
      ongoing: now - lastOff <= b.gap_min * MIN,
      feeders: new Set(c.map((x) => x.feeder)).size,
      reports: c.length,
      cities: [...byCity].map(([city, s]) => ({ city, feeders: s.size })).sort((p, q) => q.feeders - p.feeders || p.city.localeCompare(q.city)),
      timeline: timeline(span),
      areas: areas(span, index),
      news: newsSignal(headlines, start, r),
    });
  }
  return events.reverse();
}

function qualifies(c: Report[], index: FeederIndex, r: Rules): boolean {
  const b = r.big_outage;
  let j = 0;
  for (let i = 0; i < c.length; i++) {
    while (c[i].minute - c[j].minute >= b.window_min * MIN) j++;
    const byCity = new Map<string, Set<string>>();
    for (const x of c.slice(j, i + 1)) {
      const city = index.get(x.feeder)!.city;
      byCity.set(city, (byCity.get(city) ?? new Set()).add(x.feeder));
    }
    const total = [...byCity.values()].reduce((s, v) => s + v.size, 0);
    const cities = [...byCity.values()].filter((v) => v.size >= b.min_feeders_per_city).length;
    if (total >= b.min_feeders && cities >= b.min_cities) return true;
  }
  return false;
}

function timeline(span: Report[]): MinuteRow[] {
  const m = new Map<number, MinuteRow>();
  for (const x of span) {
    const row = m.get(x.minute) ?? { minute: iso(x.minute), off: 0, back: 0, low: 0 };
    row[x.kind]++;
    m.set(x.minute, row);
  }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

function areas(span: Report[], index: FeederIndex): AreaRow[] {
  const m = new Map<string, { row: AreaRow; feeders: Set<string>; firstOff: number | null; firstBack: number | null }>();
  for (const x of span) {
    const meta = index.get(x.feeder)!;
    const key = `${meta.city}|${meta.area}`;
    const a = m.get(key) ?? { row: { city: meta.city, area: meta.area, feeders: 0, off: 0, back: 0, low: 0, first_off: null, first_back: null }, feeders: new Set(), firstOff: null, firstBack: null };
    a.feeders.add(x.feeder);
    a.row[x.kind]++;
    if (x.kind === "off" && a.firstOff === null) a.firstOff = x.minute;
    if (x.kind === "back" && a.firstOff !== null && a.firstBack === null) a.firstBack = x.minute;
    m.set(key, a);
  }
  return [...m.values()]
    .map((a) => ({ ...a.row, feeders: a.feeders.size, first_off: a.firstOff === null ? null : iso(a.firstOff), first_back: a.firstBack === null ? null : iso(a.firstBack) }))
    .sort((p, q) => (p.first_off ?? "~").localeCompare(q.first_off ?? "~") || p.city.localeCompare(q.city) || p.area.localeCompare(q.area));
}

/** Headlines with an outage word, published near the event's start. A second signal only. */
export function newsSignal(headlines: Headline[], start: number, r: Rules = RULES): Headline[] {
  const from = start - r.news.hours_before * 3_600_000;
  const to = start + r.news.hours_after * 3_600_000;
  const words = r.news.words.map((w) =>
    /^[\x00-\x7f]+$/.test(w) ? new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i") : new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  return headlines.filter((h) => {
    const at = Date.parse(h.published_at ?? h.first_seen_at ?? "");
    return Number.isFinite(at) && at >= from && at <= to && words.some((w) => w.test(h.title));
  }).map(({ outlet, title, link, published_at }) => ({ outlet, title, link, published_at }));
}
