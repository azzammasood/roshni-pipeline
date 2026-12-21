// Crowd outage reports API (no Cloudflare imports, so it runs under plain vitest).
//
//   POST /v1/report          {feeder, kind, turnstile?} -> store one report (kind off|back|low)
//   GET  /v1/reports/live?feeder=<id>                   -> that feeder's reports, last 30 min
//   GET  /v1/reports/events                             -> possible large-scale outages (7 days)
//                                                          with timelines and the news signal
//   GET  /v1/reports/daily                              -> daily counts per feeder (publish job)
//   GET  /v1/reports/stats                              -> daily totals and rejections (/health/)
//
// The feeder must be on the site (crowd.json's feeder list), Turnstile must pass when it is on,
// and one person may report once per feeder every per_person_feeder_min minutes. Every refusal
// is counted by reason. Nothing here decides whether a report is true.
import { type DayCounts, FEEDER_ID, type FeederIndex, type Headline, type Kind, KINDS, RULES, type RejectReason, type Report, findEvents, isKind } from "./reports";

/** What the handler needs from the reports Durable Object (time is the object's own clock). */
export interface ReportsApi {
  submit(feeder: string, kind: Kind, personFeeder: string): Promise<{ ok: true } | { ok: false; reason: RejectReason; retry_after_s: number }>;
  reject(reason: RejectReason): Promise<void>;
  since(ms: number): Promise<Report[]>;
  live(feeder: string): Promise<Record<string, unknown>>;
  daily(): Promise<(DayCounts & { date: string })[]>;
}

export type ReportDeps = {
  reports: ReportsApi;
  /** The site's feeders (from crowd.json); null when it cannot be loaded. */
  feeders: () => Promise<FeederIndex | null>;
  /** Collected headlines (news.json); [] when they cannot be loaded. */
  news: () => Promise<Headline[]>;
  visitor: string;
  now: () => number;
  verifyHuman?: (token: string) => Promise<boolean>;
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

/** One-way hash of (person, feeder): the only trace of who reported, kept for the rate window. */
export async function personFeeder(visitor: string, feeder: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${visitor}|${feeder}`));
  return [...new Uint8Array(d).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const REPORT_PATHS = ["/v1/report", "/v1/reports/live", "/v1/reports/events", "/v1/reports/daily", "/v1/reports/stats"];

/** Handles the report routes; null for any other path (the Ask API handles those). */
export async function handleReports(req: Request, deps: ReportDeps): Promise<Response | null> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!REPORT_PATHS.includes(path)) return null;
  const now = deps.now();

  if (path === "/v1/report") {
    if (req.method !== "POST") return json(405, { status: "error", reason: "POST only" });
    const refuse = async (status: number, reason: RejectReason, extra: Record<string, unknown> = {}) => {
      await deps.reports.reject(reason);
      return json(status, { status: "rejected", reason, ...extra });
    };
    const text = await req.text();
    let body: Record<string, unknown> | null = null;
    try {
      const v = text.length <= 4_096 ? JSON.parse(text) : null;
      body = v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch {
      body = null;
    }
    if (!body || typeof body.feeder !== "string" || !FEEDER_ID.test(body.feeder)) return refuse(400, "bad_request");
    if (!isKind(body.kind)) return refuse(400, "bad_kind");
    const feeders = await deps.feeders();
    if (!feeders) return refuse(503, "unavailable");
    if (!feeders.has(body.feeder)) return refuse(404, "unknown_feeder");
    if (deps.verifyHuman) {
      if (typeof body.turnstile !== "string" || !body.turnstile) return refuse(403, "no_check");
      if (!(await deps.verifyHuman(body.turnstile))) return refuse(403, "failed_check");
    }
    const r = await deps.reports.submit(body.feeder, body.kind, await personFeeder(deps.visitor, body.feeder));
    if (!r.ok) return json(429, { status: "rejected", reason: r.reason, retry_after_s: r.retry_after_s });
    return json(200, { status: "ok", ...(await deps.reports.live(body.feeder)) });
  }

  if (req.method !== "GET") return json(405, { status: "error", reason: "GET only" });

  if (path === "/v1/reports/live") {
    const feeder = url.searchParams.get("feeder") ?? "";
    if (!FEEDER_ID.test(feeder)) return json(400, { status: "error", reason: "feeder needed" });
    return json(200, { status: "ok", ...(await deps.reports.live(feeder)) });
  }

  if (path === "/v1/reports/events") {
    const [feeders, news] = await Promise.all([deps.feeders(), deps.news()]);
    if (!feeders) return json(503, { status: "error", reason: "feeder list unavailable" });
    const reports = await deps.reports.since(now - 7 * 86_400_000);
    return json(200, { status: "ok", rules: RULES.big_outage, events: findEvents(reports, feeders, now, news) });
  }

  const days = await deps.reports.daily();
  if (path === "/v1/reports/daily") {
    return json(200, {
      status: "ok",
      kinds: KINDS,
      days: days.map((d) => ({
        date: d.date,
        feeders: Object.entries(d.feeders).map(([feeder_id, c]) => ({ feeder_id, off: c[0], back: c[1], low: c[2] })),
        rejected: d.rejected,
      })),
    });
  }
  // /v1/reports/stats: the last 30 days, totals only.
  return json(200, {
    status: "ok",
    days: days.slice(-30).map((d) => {
      const c = Object.values(d.feeders);
      const sum = (i: number) => c.reduce((s, x) => s + x[i], 0);
      return { date: d.date, off: sum(0), back: sum(1), low: sum(2), feeders: c.length, rejected: d.rejected };
    }),
  });
}

/** crowd.json (the export) -> feeder index. */
export function feederIndex(doc: unknown): FeederIndex | null {
  const rows = (doc as { data?: { feeders?: { feeder_id: string; city: string; area: string }[] } })?.data?.feeders;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return new Map(rows.map((f) => [f.feeder_id, { city: f.city, area: f.area }]));
}
