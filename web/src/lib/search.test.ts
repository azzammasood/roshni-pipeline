import { describe, expect, it } from "vitest";
import { matchesSearch, searchItems, searchText } from "./search";

describe("matchesSearch", () => {
  it("ignores periods both ways", () => {
    expect(matchesSearch("090001 SECHS Rawalpindi", "S.E.C.H.S")).toBe(true);
    expect(matchesSearch("F.E.C.H.S", "fechs")).toBe(true);
  });
  it("ignores case and extra spaces", () => {
    expect(matchesSearch("Model  Town", " model town ")).toBe(true);
  });
  it("still rejects other names", () => {
    expect(matchesSearch("PAECHS", "S.E.C.H.S")).toBe(false);
  });
  it("normalises text", () => expect(searchText(" A.B  c ")).toBe("ab c"));
});

describe("search aliases", () => {
  it("lets 090001 be found by its bill name and sub-division", async () => {
    const { searchAliases } = await import("./searchAliases");
    const text = `SECHS 090001 ${searchAliases("iesco:rawalpindi:090001")}`;
    for (const q of ["F.E.C.H.S", "fechs", "korang", "Korang Town", "S.E.C.H.S"])
      expect(matchesSearch(text, q)).toBe(true);
    expect(searchAliases("iesco:none")).toBe("");
    expect(searchAliases("ke:none")).toBe("Karachi");
  });

  it("adds the words visitors sent that the publish kept", async () => {
    const { searchAliases } = await import("./searchAliases");
    const text = `Gulshan ${searchAliases("ke:a", ["Old Town", "Bahria"])}`;
    expect(matchesSearch(text, "old town")).toBe(true);
    expect(matchesSearch(text, "bahria")).toBe(true);
    expect(searchAliases("iesco:rawalpindi:090001", ["Kurri"])).toMatch(/ Kurri$/);
  });
});

describe("searchItems", () => {
  const names = [
    "BHARAKHAU 1 UNIVERSTY Islamabad",
    "G-10/4 G-9 Islamabad",
    "G-11/4 F-11 Islamabad",
    "SOWAN GARDEN 1 NPF Rawalpindi",
    "SECHS NPF Rawalpindi Korang Town",
    "MEHRAN TOWN IBC - Korangi - II Karachi",
    "BASRA SOAP IBC - Layari - II Karachi",
  ];
  const find = (q: string) => searchItems(names, (n) => n, q).map((n) => names.indexOf(n));
  it.each([
    ["g10/4", [1]],
    ["G 10 4", [1]],
    ["sector g-10", [1]],
    ["soan garden", [3]],
    ["garden soan", [3]],
    ["Bhara Kahu", [0]],
    ["barakahu", [0]],
    ["korang town", [4]],
    ["korang town islamabad", [4]],
    ["کورنگ ٹاؤن", [4]],
    ["lyari", [6]],
    ["orangi town", []],
    ["لیاری", [6]],
    ["nowhere", []],
  ])("%s", (q, want) => expect(find(q)).toEqual(want));
  it("lists everything for an empty query", () => expect(find(" . ")).toHaveLength(names.length));
});

describe("nearArea", () => {
  const areaNames = Array.from({ length: 7 }, (_, i) => (i === 6 ? "BASRA SOAP IBC - Layari - II" : `X${i} IBC - Malir`));
  it("areaNames the wider area of a neighbourhood without a feeder", async () => {
    const { nearArea } = await import("./searchAreas");
    expect(nearArea("Agra Taj Colony, Karachi")?.label).toBe("Lyari");
    expect(nearArea("Lines Area")?.term).toBe("jacobline");
    expect(nearArea("Korang Town")).toBeNull();
    expect(searchItems(areaNames, (n) => n, nearArea("singo line")!.term, false)).toEqual([areaNames[6]]);
  });
});

it("prefers the whole phrase to its separate words", () => {
  const items = ["AZEEM PARK IBC - Gulshan", "GARDEN CITY GULSHAN-E-MAYMAR IBC - Gadap"];
  expect(searchItems(items, (n) => n, "gulshan e iqbal")).toEqual([items[0]]);
});
