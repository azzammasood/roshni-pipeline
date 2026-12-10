import { describe, expect, it } from "vitest";
import type { Feeder } from "@/types/v1";
import { feedersIn, namedPlace, placeMatches } from "./place";

const feeder = (p: Partial<Feeder>): Feeder =>
  ({
    atc_loss_pct: null,
    category: null,
    circle: null,
    feeder_code: null,
    feeder_id: p.name ?? "x",
    grid: null,
    has_schedule: true,
    ibc: null,
    in_feeder_list: null,
    localities: [],
    name: "X",
    schedule_match_confidence: null,
    schedule_match_method: null,
    source: "iesco",
    ...p,
  }) as Feeder;

const BANI = feeder({ name: "IMRAN KHAN (MOHRA NOOR BANI GALA)", circle: "islamabad", grid: "BANI GALA" });
const SADDAR = feeder({ name: "SADDAR BAZAR", circle: "rawalpindi", grid: "SADDAR" });
const KORANGI = feeder({ name: "D AREA", source: "kelectric", ibc: "IBC - Korangi - I", grid: "KORANGI SOUTH" });
const ALL = [BANI, SADDAR, KORANGI];

describe("a place named in a personal question (owner test, 2026-12-10)", () => {
  it("finds Pindi as Rawalpindi, which is not the pinned Bani Gala feeder", () => {
    const p = namedPlace("How much load shedding does Pindi have today", ALL);
    expect(p).toEqual({ label: "Pindi", term: "rawalpindi" });
    expect(placeMatches(p!, BANI)).toBe(false);
    expect(placeMatches(p!, SADDAR)).toBe(true);
  });

  it("finds Bani Gala, which is the pinned feeder's own place", () => {
    const p = namedPlace("How much load shedding does Bani Gala have today", ALL);
    expect(p?.term).toBe("bani gala");
    expect(placeMatches(p!, BANI)).toBe(true);
  });

  it("finds Karachi and K-Electric IBCs", () => {
    expect(namedPlace("Will Korangi have power cuts tonight?", ALL)?.term).toBe("korangi");
    const k = namedPlace("load shedding in karachi today", ALL);
    expect(placeMatches(k!, KORANGI)).toBe(true);
    expect(placeMatches(k!, BANI)).toBe(false);
  });

  it("lists the feeders a place covers: one for a feeder's name, many for an area", () => {
    expect(feedersIn(namedPlace("bani gala today", ALL)!, ALL)).toEqual([BANI]);
    const many = [...ALL, feeder({ name: "LAL KURTI", circle: "rawalpindi" })];
    expect(feedersIn(namedPlace("pindi today", many)!, many)).toHaveLength(2);
  });

  it("names no place in a plain personal question", () => {
    expect(namedPlace("Will I get load shedding today?", ALL)).toBeNull();
    expect(namedPlace("When will my light go tonight", ALL)).toBeNull();
  });
});
