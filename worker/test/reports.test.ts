import { describe, expect, it } from "vitest";
import { MapStore } from "../src/quota";
import { type FeederIndex, type Headline, type Kind, RULES, type RejectReason, type Report, Reports, findEvents, newsSignal } from "../src/reports";
import { type ReportsApi, feederIndex, handleReports, personFeeder } from "../src/reportsApi";

const T0 = Date.parse("2026-12-21T09:00:00Z"); // 14:00 in Karachi
const MIN = 60_000;

const INDEX: FeederIndex = new Map([
  ["iesco:islamabad:090001", { city: "islamabad", area: "G-6" }],
  ["iesco:islamabad:090002", { city: "islamabad", area: "G-6" }],
  ["ke:3ARMU", { city: "Karachi", area: "Landhi" }],
]);

/** The Durable Object's methods over a MapStore and a settable clock. */
function api(store = new MapStore()) {
  const clock = { now: T0 };
  const r = new Reports(store);
  const reports: ReportsApi = {
    submit: (f, k, p) => r.submit(f, k, p, clock.now),
    reject: (reason) => r.reject(reason, clock.now),
    since: (ms) => r.since(ms, clock.now),
    live: (f) => r.live(f, clock.now),
    daily: () => r.daily(),
  };
  return { r, reports, clock, store };
}

function call(
  a: ReturnType<typeof api>,
  path: string,
  o: { body?: unknown; visitor?: string; human?: boolean | null; feeders?: FeederIndex | null; news?: Headline[] } = {},
) {
  const req = new Request(`https://w.example${path}`, o.body === undefined ? {} : { method: "POST", body: typeof o.body === "string" ? o.body : JSON.stringify(o.body) });
  return handleReports(req, {
    reports: a.reports,
    feeders: async () => (o.feeders === undefined ? INDEX : o.feeders),
    news: async () => o.news ?? [],
    visitor: o.visitor ?? "v1",
    now: () => a.clock.now,
    verifyHuman: o.human === null ? undefined : async (t) => (o.human ?? true) && t === "ok",
  });
}

const report = (feeder: string, kind: Kind = "off", turnstile = "ok") => ({ feeder, kind, turnstile });

describe("POST /v1/report", () => {
  it("stores feeder, kind and minute only, and returns the feeder's live counts", async () => {
    const a = api();
    a.clock.now = T0 + 42_123;
    const res = (await call(a, "/v1/report", { body: report("iesco:islamabad:090001") }))!;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ status: "ok", off: 1, back: 0, low: 0, threshold: 3, window_min: 30, last_off: "2026-12-21T09:00:00Z" });
    const stored = [...a.store.m].filter(([k]) => k.startsWith("m:"));
    expect(stored).toEqual([["m:2026-12-21T09:00", [["iesco:islamabad:090001", "off"]]]]);
    // No IP, visitor id or token anywhere in the store: the limiter key is a one-way hash.
    const dump = JSON.stringify([...a.store.m]);
    expect(dump).not.toContain("v1");
    expect(dump).not.toContain("ok\"");
    expect([...a.store.m.keys()].some((k) => k === `p:${"x"}`)).toBe(false);
  });

  it("allows one report per person per feeder every 15 minutes", async () => {
    const a = api();
    const f = "iesco:islamabad:090001";
    expect((await call(a, "/v1/report", { body: report(f) }))!.status).toBe(200);
    a.clock.now += 14 * MIN;
    const again = (await call(a, "/v1/report", { body: report(f, "back") }))!;
    expect(again.status).toBe(429);
    expect(await again.json()).toMatchObject({ reason: "too_soon", retry_after_s: 60 });
    // Another feeder, or another person, is fine.
    expect((await call(a, "/v1/report", { body: report("iesco:islamabad:090002") }))!.status).toBe(200);
    expect((await call(a, "/v1/report", { body: report(f), visitor: "v2" }))!.status).toBe(200);
    a.clock.now += MIN;
    expect((await call(a, "/v1/report", { body: report(f, "back") }))!.status).toBe(200);
  });

  it("refuses and counts by reason: bad body, kind, unknown feeder, Turnstile", async () => {
    const a = api();
    const cases: [unknown, number, RejectReason, Parameters<typeof call>[2]?][] = [
      ["not json", 400, "bad_request"],
      [{ feeder: "DROP TABLE", kind: "off" }, 400, "bad_request"],
      [{ feeder: "iesco:islamabad:090001", kind: "maybe" }, 400, "bad_kind"],
      [report("iesco:islamabad:999999"), 404, "unknown_feeder"],
      [{ feeder: "iesco:islamabad:090001", kind: "off" }, 403, "no_check"],
      [report("iesco:islamabad:090001", "off", "bad"), 403, "failed_check"],
      [report("iesco:islamabad:090001"), 503, "unavailable", { feeders: null }],
    ];
    for (const [body, status, reason, o] of cases) {
      const res = (await call(a, "/v1/report", { body, ...o }))!;
      expect([res.status, ((await res.json()) as { reason: string }).reason]).toEqual([status, reason]);
    }
    const day = (await a.r.daily())[0];
    expect(day.feeders).toEqual({});
    expect(day.rejected).toEqual({ bad_request: 2, bad_kind: 1, unknown_feeder: 1, no_check: 1, failed_check: 1, unavailable: 1 });
  });

  it("works without Turnstile when it is off", async () => {
    const a = api();
    expect((await call(a, "/v1/report", { body: { feeder: "ke:3ARMU", kind: "low" }, human: null }))!.status).toBe(200);
  });

  it("caps the whole site per minute", async () => {
    const a = api();
    for (let i = 0; i < RULES.site_per_minute; i++) expect((await a.r.submit("ke:3ARMU", "off", `p${i}`, T0)).ok).toBe(true);
    expect(await a.r.submit("ke:3ARMU", "off", "late", T0 + 1000)).toMatchObject({ ok: false, reason: "site_busy", retry_after_s: 59 });
    expect((await a.r.submit("ke:3ARMU", "off", "late", T0 + MIN)).ok).toBe(true);
  });
});

describe("live counts and daily counts", () => {
  it("counts the last 30 minutes only", async () => {
    const a = api();
    const f = "iesco:islamabad:090001";
    for (const p of ["a", "b", "c"]) await a.r.submit(f, "off", p, T0);
    await a.r.submit(f, "back", "d", T0 + 20 * MIN);
    expect(await a.r.live(f, T0 + 29 * MIN)).toMatchObject({ off: 3, back: 1, last_back: "2026-12-21T09:20:00Z" });
    expect(await a.r.live(f, T0 + 31 * MIN)).toMatchObject({ off: 0, back: 1 });
    const res = (await call(a, `/v1/reports/live?feeder=${f}`))!;
    expect(await res.json()).toMatchObject({ status: "ok", feeder: f });
    expect((await call(a, "/v1/reports/live?feeder=x"))!.status).toBe(400);
  });

  it("keeps daily counts by Pakistan day, per feeder and kind", async () => {
    const a = api();
    await a.r.submit("ke:3ARMU", "off", "a", Date.parse("2026-12-21T18:59:00Z")); // 23:59 PKT
    await a.r.submit("ke:3ARMU", "low", "b", Date.parse("2026-12-21T19:01:00Z")); // 00:01 next day
    a.clock.now = Date.parse("2026-12-21T19:05:00Z");
    const daily = (await (await call(a, "/v1/reports/daily"))!.json()) as { days: unknown[] };
    expect(daily.days).toEqual([
      { date: "2026-12-21", feeders: [{ feeder_id: "ke:3ARMU", off: 1, back: 0, low: 0 }], rejected: {} },
      { date: "2026-12-22", feeders: [{ feeder_id: "ke:3ARMU", off: 0, back: 0, low: 1 }], rejected: {} },
    ]);
    const stats = (await (await call(a, "/v1/reports/stats"))!.json()) as { days: unknown[] };
    expect(stats.days[1]).toEqual({ date: "2026-12-22", off: 0, back: 0, low: 1, feeders: 1, rejected: {} });
  });

  it("sweeps old reports, old days and expired limiter hashes", async () => {
    const a = api();
    await a.r.submit("ke:3ARMU", "off", "a", T0);
    expect(await a.r.sweep(T0 + 16 * MIN)).toBe(1); // the limiter hash
    expect(await a.r.sweep(T0 + 9 * 86_400_000)).toBe(1); // the minute (the "site" key and the day stay)
    expect(await a.r.since(T0 - MIN, T0 + 9 * 86_400_000)).toEqual([]);
    expect((await a.r.daily()).length).toBe(1);
    expect(await a.r.sweep(T0 + 401 * 86_400_000)).toBe(1);
  });
});

/** n feeders in each city, all reporting off between start and start + spread minutes. */
function outage(cities: Record<string, number>, start = T0, spread = 5) {
  const index: FeederIndex = new Map();
  const reports: Report[] = [];
  let i = 0;
  for (const [city, n] of Object.entries(cities)) {
    for (let k = 0; k < n; k++, i++) {
      const id = `iesco:${city}:${String(i).padStart(6, "0")}`;
      index.set(id, { city, area: `${city}-grid-${k % 2}` });
      reports.push({ feeder: id, kind: "off", minute: start + ((i % (spread + 1)) * MIN) });
    }
  }
  return { index, reports: reports.sort((a, b) => a.minute - b.minute) };
}

describe("big-outage flag", () => {
  it("flags many feeders in two cities within a few minutes", () => {
    const { index, reports } = outage({ islamabad: 6, rawalpindi: 5 });
    const back = [...index.keys()].slice(0, 3).map((feeder, j) => ({ feeder, kind: "back" as const, minute: T0 + (40 + j) * MIN }));
    const ev = findEvents([...reports, ...back], index, T0 + 60 * MIN);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ id: "2026-12-21T09:00", start: "2026-12-21T09:00:00Z", feeders: 11, reports: 11, ongoing: false });
    expect(ev[0].cities).toEqual([{ city: "islamabad", feeders: 6 }, { city: "rawalpindi", feeders: 5 }]);
    expect(ev[0].timeline[0]).toEqual({ minute: "2026-12-21T09:00:00Z", off: 2, back: 0, low: 0 });
    expect(ev[0].timeline.at(-1)).toEqual({ minute: "2026-12-21T09:42:00Z", off: 0, back: 1, low: 0 });
    const first = ev[0].areas[0];
    expect(first).toMatchObject({ city: "islamabad", first_off: "2026-12-21T09:00:00Z" });
    expect(ev[0].areas.find((a) => a.first_back)?.first_back).toBe("2026-12-21T09:40:00Z");
  });

  it("does not flag one city, too few feeders, or reports spread over hours", () => {
    expect(findEvents(outage({ islamabad: 20 }).reports, outage({ islamabad: 20 }).index, T0)).toEqual([]);
    const few = outage({ islamabad: 4, rawalpindi: 4 });
    expect(findEvents(few.reports, few.index, T0)).toEqual([]);
    const thin = outage({ islamabad: 3, rawalpindi: 9 });
    expect(findEvents(thin.reports, thin.index, T0 + 10 * MIN)).toHaveLength(1);
    const lopsided = outage({ islamabad: 2, rawalpindi: 12 });
    expect(findEvents(lopsided.reports, lopsided.index, T0)).toEqual([]);
    // Same feeders, one every 15 minutes: never 10 within 10 minutes.
    const slow = outage({ islamabad: 6, rawalpindi: 6 });
    const spread = slow.reports.map((r, j) => ({ ...r, minute: T0 + j * 15 * MIN }));
    expect(findEvents(spread, slow.index, T0 + 300 * MIN)).toEqual([]);
  });

  it("ignores reports for feeders the site does not list, and repeat reports of one feeder", () => {
    const { index, reports } = outage({ islamabad: 6, rawalpindi: 3 });
    const repeats = reports.flatMap((r) => [r, { ...r, minute: r.minute + MIN }]);
    const unknown = Array.from({ length: 5 }, (_, j) => ({ feeder: `ke:X${j}`, kind: "off" as const, minute: T0 }));
    expect(findEvents([...repeats, ...unknown], index, T0)).toEqual([]);
  });

  it("adds headlines with an outage word as a second signal", () => {
    const { index, reports } = outage({ islamabad: 6, rawalpindi: 5 });
    const h = (title: string, at: string): Headline => ({ outlet: "Dawn", title, link: `https://x/${title}`, published_at: at });
    const news = [
      h("Major power breakdown hits Islamabad", "2026-12-21T10:30:00Z"),
      h("Blackouts reported across north", "2026-12-19T10:30:00Z"), // too early
      h("Load-shedding schedule revised", "2026-12-21T10:00:00Z"), // no outage word
      h("ملک میں بجلی کا بریک ڈاؤن", "2026-12-21T07:00:00Z"),
      h("Breakdowns of meters", "2026-12-21T10:00:00Z"), // "breakdowns" is not the word
    ];
    const ev = findEvents(reports, index, T0, news);
    expect(ev[0].ongoing).toBe(true);
    expect(ev[0].news.map((x) => x.title)).toEqual(["Major power breakdown hits Islamabad", "ملک میں بجلی کا بریک ڈاؤن"]);
    expect(newsSignal(news, T0 + 72 * 3_600_000)).toEqual([]);
  });

  it("serves events over the API from the stored reports", async () => {
    const a = api();
    const { index, reports } = outage({ islamabad: 6, rawalpindi: 5 });
    for (const [j, r] of reports.entries()) await a.r.submit(r.feeder, "off", `p${j}`, r.minute);
    a.clock.now = T0 + 10 * MIN;
    const body = (await (await call(a, "/v1/reports/events", { feeders: index }))!.json()) as { events: unknown[]; rules: unknown };
    expect(body.events).toHaveLength(1);
    expect(body.rules).toEqual(RULES.big_outage);
  });
});

describe("helpers", () => {
  it("builds the feeder index from crowd.json", () => {
    expect(feederIndex({ data: { feeders: [{ feeder_id: "ke:A", city: "Karachi", area: "Landhi" }] } })?.get("ke:A")).toEqual({ city: "Karachi", area: "Landhi" });
    expect(feederIndex(null)).toBeNull();
    expect(feederIndex({ data: { feeders: [] } })).toBeNull();
  });

  it("hashes person and feeder one way, differently per feeder", async () => {
    const a = await personFeeder("v1", "ke:A");
    expect(a).toMatch(/^[0-9a-f]{24}$/);
    expect(a).not.toBe(await personFeeder("v1", "ke:B"));
  });

  it("leaves other paths to the Ask API", async () => {
    expect(await call(api(), "/v1/ask")).toBeNull();
  });
});
