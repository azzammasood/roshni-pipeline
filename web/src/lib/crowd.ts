// Crowd outage reports (owner, 2026-12-21; docs/crowd-reports.md): what people pressed on a
// feeder page (Power off, Power back, Low or unstable voltage), sent to the Worker (worker/src/
// reports.ts) and read back live. Reports are not measurements and not confirmations; the site
// only says how many people said what, and when.
import { ASK_URL } from "./ask/api";
import { karachiDate, karachiMinuteOfDay } from "./time";
import { windowActive } from "./darkNow";

export const REPORTS_ON = Boolean(ASK_URL);
export const KINDS = ["off", "back", "low"] as const;
export type Kind = (typeof KINDS)[number];

export type Live = {
  feeder: string;
  window_min: number;
  threshold: number;
  off: number;
  back: number;
  low: number;
  last_off: string | null;
  last_back: string | null;
};
export type SendResult =
  | { status: "ok"; live: Live }
  | { status: "rejected"; reason: string; retry_after_s?: number }
  | { status: "error" };

export type MinuteRow = { minute: string; off: number; back: number; low: number };
export type AreaRow = {
  city: string;
  area: string;
  feeders: number;
  off: number;
  back: number;
  low: number;
  first_off: string | null;
  first_back: string | null;
};
export type Headline = { outlet: string; title: string; link: string; published_at: string | null };
export type CrowdEvent = {
  id: string;
  start: string;
  last_off: string;
  ongoing: boolean;
  feeders: number;
  reports: number;
  cities: { city: string; feeders: number }[];
  timeline: MinuteRow[];
  areas: AreaRow[];
  news: Headline[];
};
export type ReportStatsDay = { date: string; off: number; back: number; low: number; feeders: number; rejected: Record<string, number> };

async function get<T>(path: string): Promise<T | null> {
  if (!ASK_URL) return null;
  try {
    const r = await fetch(`${ASK_URL}${path}`);
    const body = (await r.json()) as T & { status?: string };
    return body.status === "ok" ? body : null;
  } catch {
    return null;
  }
}

export async function sendReport(feeder: string, kind: Kind, turnstile: string | null): Promise<SendResult> {
  try {
    const r = await fetch(`${ASK_URL}/v1/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(turnstile ? { feeder, kind, turnstile } : { feeder, kind }),
    });
    const body = (await r.json()) as Live & { status: string; reason?: string; retry_after_s?: number };
    if (body.status === "ok") return { status: "ok", live: body };
    if (body.status === "rejected") return { status: "rejected", reason: body.reason ?? "", retry_after_s: body.retry_after_s };
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export const fetchLive = (feeder: string) => get<Live>(`/v1/reports/live?feeder=${encodeURIComponent(feeder)}`);
export const fetchEvents = async () => (await get<{ events: CrowdEvent[] }>("/v1/reports/events"))?.events ?? null;
export const fetchReportStats = async () => (await get<{ days: ReportStatsDay[] }>("/v1/reports/stats"))?.days ?? null;

/** What a feeder's published plans say about one instant (all from the export, nothing live). */
export type FeederPlans = {
  effective_from?: string | null;
  daily_windows?: { start_min: number; end_min: number }[] | null;
  /** IESCO: minutes dark per local hour under each level ("2" .. "12"). */
  scenario_levels?: Record<string, number[]> | null;
  /** Planned shutdowns and announced maintenance for this feeder. */
  windows: { start_utc: string; end_utc: string }[];
};

/**
 * Does any published plan show this feeder without power at `at`? K-Electric: its daily schedule.
 * IESCO publishes one schedule per load-shedding level and never says which is in force, so a
 * feeder counts as scheduled dark if any level has it dark this hour. Planned shutdowns and
 * announced maintenance count too. Only when this is false can reports be "unscheduled".
 */
export function scheduledDark(p: FeederPlans, at: Date): boolean {
  const t = at.getTime();
  if (p.windows.some((w) => Date.parse(w.start_utc) <= t && t < Date.parse(w.end_utc))) return true;
  if (p.effective_from && p.effective_from > karachiDate(at)) return false;
  const minute = karachiMinuteOfDay(at);
  if ((p.daily_windows ?? []).some((w) => windowActive(w.start_min, w.end_min, minute))) return true;
  const hour = Math.floor(minute / 60);
  return Object.values(p.scenario_levels ?? {}).some((hours) => (hours?.[hour] ?? 0) > 0);
}

/** "Unscheduled outage reported": enough Power off reports while no plan shows the feeder dark. */
export function unscheduled(live: Live | null, plans: FeederPlans, at: Date): boolean {
  return live !== null && live.off >= live.threshold && !scheduledDark(plans, at);
}

/** A feeder's plans from export rows, keeping only windows that end after `since` (ms). */
export function plansFor(
  profile: { effective_from?: string | null; daily_windows?: FeederPlans["daily_windows"]; scenario_levels?: FeederPlans["scenario_levels"] } | undefined,
  windows: { start_utc: string; end_utc: string }[],
  since: number,
): FeederPlans {
  return {
    effective_from: profile?.effective_from ?? null,
    daily_windows: profile?.daily_windows ?? null,
    scenario_levels: profile?.scenario_levels ?? null,
    windows: windows.filter((w) => Date.parse(w.end_utc) > since).map(({ start_utc, end_utc }) => ({ start_utc, end_utc })),
  };
}
