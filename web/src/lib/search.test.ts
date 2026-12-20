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
