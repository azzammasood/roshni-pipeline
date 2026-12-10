// A place named in a personal question ("How much load shedding does Pindi have today?"). The
// schedule engine answers for the feeder pinned in this browser; when the question names a place
// that is not that feeder's, answering with the pinned feeder would be wrong (owner, 2026-12-10).
// Deterministic, from the published feeder list: IESCO circles, K-Electric IBCs and grids, feeder
// names, and a few everyday short forms.
import type { Feeder } from "@/types/v1";
import { circleName } from "../names";

export type NamedPlace = {
  /** As the question said it, tidied: "Pindi", "Bani Gala". */
  label: string;
  /** What the feeder finder searches for: "rawalpindi", "bani gala". */
  term: string;
};

// Everyday names for the places Roshni covers -> the word the feeder data uses.
const ALIASES: Record<string, string> = {
  pindi: "rawalpindi",
  rwp: "rawalpindi",
  isb: "islamabad",
  isloo: "islamabad",
  khi: "karachi",
  lyari: "layari",
};
// Words that are also feeder or grid names but say nothing about a place in a question.
const COMMON = new Set(
  "load shedding loadshedding power light lights electricity bijli current today tonight tomorrow now when will does have has much many how what the my our area here there feeder feeders schedule market road town city colony block sector house station main new old north south east west park garden hospital school office".split(
    " ",
  ),
);

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[’`']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

const words = (s: string) => norm(s).trim().split(" ").filter(Boolean);

/** Searchable text of a feeder: name, grid, IBC, circle (code and name), and its city. */
export function placeText(f: Feeder): string {
  const city = f.source === "kelectric" ? "karachi" : "";
  return norm([f.name, f.grid ?? "", f.ibc ?? "", f.circle ?? "", circleName(f.circle) ?? "", city].join(" "));
}

function candidates(feeders: Feeder[]): string[] {
  const out = new Set<string>(["karachi", "islamabad", "rawalpindi", "attock", "jhelum", "chakwal"]);
  const add = (s: string | null | undefined) => {
    if (!s) return;
    const w = words(s.replace(/^\s*IBC\s*-\s*/i, "").replace(/\(IND\)/i, "").replace(/\s-\s*I{1,3}$/i, ""));
    // A single word must be a real name (5+ letters, not a common word); longer names are kept.
    if (w.length === 0 || w.every((x) => COMMON.has(x) || /^\d+$/.test(x))) return;
    if (w.length === 1 && w[0].length < 5) return;
    out.add(w.join(" "));
  };
  for (const f of feeders) {
    add(f.name);
    add(f.grid);
    add(f.ibc);
    add(circleName(f.circle));
  }
  return [...out];
}

/** The longest place the question names, or null. */
export function namedPlace(question: string, feeders: Feeder[]): NamedPlace | null {
  const raw = words(question);
  const q = ` ${raw.map((w) => ALIASES[w] ?? w).join(" ")} `;
  let best: string | null = null;
  for (const c of candidates(feeders)) if (q.includes(` ${c} `) && (!best || c.length > best.length)) best = c;
  if (!best) return null;
  // The label is the question's own words where an alias was used ("Pindi", not "Rawalpindi").
  const n = best.split(" ").length;
  const mapped = raw.map((w) => ALIASES[w] ?? w);
  let label = best;
  for (let i = 0; i + n <= mapped.length; i++)
    if (mapped.slice(i, i + n).join(" ") === best) label = raw.slice(i, i + n).join(" ");
  return { label: label.replace(/\b\w/g, (c) => c.toUpperCase()), term: best };
}

/** The feeders the named place covers: one for a feeder's own name, many for an area. */
export function feedersIn(place: NamedPlace, feeders: Feeder[]): Feeder[] {
  return feeders.filter((f) => placeMatches(place, f));
}

/** True when the pinned feeder is in (or is) the named place. */
export function placeMatches(place: NamedPlace, feeder: Feeder): boolean {
  return placeText(feeder).includes(` ${place.term} `);
}
