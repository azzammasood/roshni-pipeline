// Data for the home page lead (components/HomeLead.tsx): how many Karachi feeders K-Electric's
// schedule has dark at each minute of the day, and IESCO's announced maintenance per day.
// Computed at build from the export, so the page needs no large download for it. Schedules only.
import type { DarkProfile, MaintenanceSlot, PlannedShutdown } from "@/types/v1";
import { windowActive } from "./darkNow";

/** [minute the count starts to hold, feeders scheduled dark]; the first starts at 0. */
export type Step = [number, number];

export interface KarachiDay {
  steps: Step[];
  total: number;
  effectiveFrom: string;
  /** Feeders per scheduled hours a day, most hours first. */
  hours: { h: number; n: number }[];
}
export interface MaintDay {
  date: string;
  /** Distinct feeders with an announced maintenance window that day. */
  feeders: number;
  /** Planned shutdowns listed in IESCO's press releases for that day. */
  shutdowns: number;
}

/** K-Electric's day from the profiles in effect on `today`; null when there are none. */
export function karachiDay(profiles: DarkProfile[], today: string): KarachiDay | null {
  const ke = profiles.filter(
    (p) => p.source === "kelectric" && p.daily_windows?.length && p.effective_from <= today,
  );
  if (!ke.length) return null;
  const edges = new Set([0]);
  const hours = new Map<number, number>();
  for (const p of ke) {
    let minutes = 0;
    for (const w of p.daily_windows!) {
      edges.add(w.start_min % 1440).add(w.end_min % 1440);
      minutes += (w.end_min - w.start_min + 1440) % 1440 || 1440;
    }
    hours.set(minutes / 60, (hours.get(minutes / 60) ?? 0) + 1);
  }
  const steps: Step[] = [];
  for (const m of [...edges].sort((a, b) => a - b)) {
    const n = ke.filter((p) => p.daily_windows!.some((w) => windowActive(w.start_min, w.end_min, m))).length;
    if (steps.at(-1)?.[1] !== n) steps.push([m, n]);
  }
  return {
    steps,
    total: ke.length,
    effectiveFrom: ke.map((p) => p.effective_from).sort().at(-1)!,
    hours: [...hours].map(([h, n]) => ({ h, n })).sort((a, b) => b.h - a.h),
  };
}

export const countAt = (steps: Step[], minute: number) => steps.findLast(([m]) => m <= minute)?.[1] ?? 0;

/** The first period with the day's highest count. */
export function peakOf(steps: Step[]): { start: number; end: number; count: number } {
  const count = Math.max(...steps.map((s) => s[1]));
  const i = steps.findIndex((s) => s[1] === count);
  return { start: steps[i][0], end: steps[i + 1]?.[0] ?? 1440, count };
}

export type NextChange =
  | { kind: "starts"; at: number }
  | { kind: "peakNow" }
  | { kind: "peakAt"; at: number }
  | { kind: "noneBy"; at: number };

/** What comes next: the first windows when none are on, else the sooner of the day's peak and the
 *  next time none are scheduled (the clock wraps at midnight: the schedule repeats daily). */
export function nextChange(steps: Step[], minute: number): NextChange {
  const until = (m: number) => (m - minute + 1440) % 1440 || 1440;
  const soonest = (ms: number[]) => ms.sort((a, b) => until(a) - until(b))[0];
  const now = countAt(steps, minute);
  const peak = peakOf(steps);
  if (now === peak.count) return { kind: "peakNow" };
  if (now === 0) return { kind: "starts", at: soonest(steps.filter((s) => s[1] > 0).map((s) => s[0])) };
  const none = soonest(steps.filter((s) => s[1] === 0).map((s) => s[0]));
  return none !== undefined && until(none) < until(peak.start)
    ? { kind: "noneBy", at: none }
    : { kind: "peakAt", at: peak.start };
}

export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Days from `from` to the last day IESCO's schedule covers, at most `max`. Later days are left
 *  out, never shown as zero: next month's workbooks may not be published yet. */
export function maintenanceDays(
  slots: MaintenanceSlot[],
  shutdowns: PlannedShutdown[],
  from: string,
  max = 10,
): MaintDay[] {
  const byDay = new Map<string, Set<string>>();
  for (const s of slots) {
    if (s.repeats_circle_window || !s.feeder_code || s.outage_date < from) continue;
    if (!byDay.has(s.outage_date)) byDay.set(s.outage_date, new Set());
    byDay.get(s.outage_date)!.add(s.feeder_code);
  }
  const last = [...byDay.keys()].sort().at(-1);
  const days: MaintDay[] = [];
  for (let i = 0; last && i < max && addDays(from, i) <= last; i++) {
    const date = addDays(from, i);
    days.push({
      date,
      feeders: byDay.get(date)?.size ?? 0,
      shutdowns: shutdowns.filter((s) => s.outage_date === date).length,
    });
  }
  return days;
}
