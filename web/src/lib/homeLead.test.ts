import { describe, expect, it } from "vitest";
import type { DarkProfile, MaintenanceSlot, PlannedShutdown } from "@/types/v1";
import { countAt, karachiDay, maintenanceDays, nextChange, peakOf, type Step } from "./homeLead";

const ke = (windows: [number, number][], effective_from = "2026-10-23") =>
  ({
    source: "kelectric",
    effective_from,
    daily_windows: windows.map(([start_min, end_min]) => ({ start_min, end_min })),
  }) as unknown as DarkProfile;

// Two feeders in the evening, one of them past midnight; none from 02:05 to 07:05.
const day = karachiDay([ke([[1115, 1235], [1325, 125]]), ke([[425, 545], [1115, 1175]]), ke([[0, 60]], "2027-01-01")], "2026-12-25")!;

describe("karachiDay", () => {
  it("counts feeders per minute, across midnight, and skips a schedule not yet in effect", () => {
    expect(day.total).toBe(2);
    expect(day.steps).toEqual([[0, 1], [125, 0], [425, 1], [545, 0], [1115, 2], [1175, 1], [1235, 0], [1325, 1]]);
    expect(day.hours).toEqual([{ h: 6, n: 1 }, { h: 3, n: 1 }]);
    expect(countAt(day.steps, 1439)).toBe(1);
    expect(countAt(day.steps, 125)).toBe(0);
  });
  it("is null without a schedule in effect", () => {
    expect(karachiDay([ke([[0, 60]], "2027-01-01")], "2026-12-25")).toBeNull();
  });
  it("finds the peak", () => {
    expect(peakOf(day.steps)).toEqual({ start: 1115, end: 1175, count: 2 });
  });
});

describe("nextChange", () => {
  const steps: Step[] = [[0, 301], [125, 0], [425, 129], [1115, 566], [1145, 539]];
  it.each([
    [30, { kind: "noneBy", at: 125 }],
    [200, { kind: "starts", at: 425 }],
    [600, { kind: "peakAt", at: 1115 }],
    [1115, { kind: "peakNow" }],
    [1424, { kind: "noneBy", at: 125 }],
  ])("at minute %i", (minute, expected) => {
    expect(nextChange(steps, minute)).toEqual(expected);
  });
  it("names the peak when some feeder is always dark", () => {
    expect(nextChange([[0, 5], [600, 9], [700, 5]], 800)).toEqual({ kind: "peakAt", at: 600 });
  });
});

describe("maintenanceDays", () => {
  const slot = (outage_date: string, feeder_code: string, repeats_circle_window = false) =>
    ({ outage_date, feeder_code, repeats_circle_window }) as MaintenanceSlot;
  it("counts distinct feeders and stops at the last published day", () => {
    const days = maintenanceDays(
      [slot("2026-12-24", "1"), slot("2026-12-25", "1"), slot("2026-12-25", "1"), slot("2026-12-25", "2", true), slot("2026-12-27", "3")],
      [{ outage_date: "2026-12-25" } as PlannedShutdown],
      "2026-12-25",
    );
    expect(days).toEqual([
      { date: "2026-12-25", feeders: 1, shutdowns: 1 },
      { date: "2026-12-26", feeders: 0, shutdowns: 0 },
      { date: "2026-12-27", feeders: 1, shutdowns: 0 },
    ]);
  });
  it("is empty when nothing is published from that day on", () => {
    expect(maintenanceDays([slot("2026-12-01", "1")], [], "2026-12-25")).toEqual([]);
  });
});
