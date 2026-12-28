import { describe, expect, it } from "vitest";
import { matchesSearch, searchText } from "./search";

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
    expect(searchAliases("ke:none")).toBe("");
  });

  it("adds the words visitors sent that the publish kept", async () => {
    const { searchAliases } = await import("./searchAliases");
    const text = `Gulshan ${searchAliases("ke:a", ["Old Town", "Bahria"])}`;
    expect(matchesSearch(text, "old town")).toBe(true);
    expect(matchesSearch(text, "bahria")).toBe(true);
    expect(searchAliases("iesco:rawalpindi:090001", ["Kurri"])).toContain("Korang Kurri");
  });
});
