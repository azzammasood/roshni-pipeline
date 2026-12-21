import { describe, expect, it } from "vitest";
import { type FeederPlans, type Live, scheduledDark, unscheduled } from "./crowd";

const pkt = (iso: string) => new Date(`${iso}+05:00`);
const live = (off: number): Live => ({ feeder: "ke:A", window_min: 30, threshold: 3, off, back: 0, low: 0, last_off: null, last_back: null });

const KE: FeederPlans = { effective_from: "2026-08-05", daily_windows: [{ start_min: 22 * 60 + 35, end_min: 2 * 60 + 5 }], windows: [] };
const levels = (darkHour: number): Record<string, number[]> => ({ "2": Array.from({ length: 24 }, (_, h) => (h === darkHour ? 60 : 0)) });
const IESCO: FeederPlans = { effective_from: "2026-09-01", scenario_levels: levels(14), windows: [] };

describe("scheduledDark", () => {
  it("follows K-Electric's daily windows across midnight", () => {
    expect(scheduledDark(KE, pkt("2026-12-21T23:00"))).toBe(true);
    expect(scheduledDark(KE, pkt("2026-12-21T01:59"))).toBe(true);
    expect(scheduledDark(KE, pkt("2026-12-21T12:00"))).toBe(false);
  });

  it("counts an IESCO hour dark under any level, since IESCO never says which is in force", () => {
    expect(scheduledDark(IESCO, pkt("2026-12-21T14:30"))).toBe(true);
    expect(scheduledDark(IESCO, pkt("2026-12-21T15:00"))).toBe(false);
  });

  it("counts planned shutdowns and maintenance, and ignores a schedule not yet in effect", () => {
    const w = { ...IESCO, windows: [{ start_utc: "2026-12-21T04:00:00Z", end_utc: "2026-12-21T09:00:00Z" }] };
    expect(scheduledDark(w, pkt("2026-12-21T10:00"))).toBe(true);
    expect(scheduledDark(w, pkt("2026-12-21T14:00"))).toBe(true); // 09:00Z = 14:00 PKT, level hour
    expect(scheduledDark({ ...KE, effective_from: "2027-01-01" }, pkt("2026-12-21T23:00"))).toBe(false);
  });
});

describe("unscheduled", () => {
  it("needs the threshold of Power off reports and no plan showing the feeder dark", () => {
    const noon = pkt("2026-12-21T12:00");
    expect(unscheduled(live(3), KE, noon)).toBe(true);
    expect(unscheduled(live(2), KE, noon)).toBe(false);
    expect(unscheduled(live(5), KE, pkt("2026-12-21T23:00"))).toBe(false); // scheduled: not unscheduled
    expect(unscheduled(null, KE, noon)).toBe(false);
  });
});
