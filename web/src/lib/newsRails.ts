// The home page's two headline columns: the newer half on the start side, the older half on the
// end side, at most `RAIL` each. Order is the export's (newest first).
import { karachiDate } from "./time";
import type { NewsHeadline } from "@/types/v1";

const RAIL = 6;
/** A newest headline older than this reads "nothing new since", so old items never pass for fresh. */
const QUIET_DAYS = 30;

export function newsRails(items: NewsHeadline[]): { latest: NewsHeadline[]; earlier: NewsHeadline[] } {
  const shown = items.slice(0, RAIL * 2);
  const half = Math.ceil(shown.length / 2);
  return { latest: shown.slice(0, half), earlier: shown.slice(half) };
}

/** The newest headline's date when it is over QUIET_DAYS old at the export's build time, else null. */
export function quietSince(items: NewsHeadline[], builtAt: string): string | null {
  const times = items.map((h) => h.published_at ?? h.first_seen_at).filter((w): w is string => !!w).sort();
  const newest = times.at(-1);
  if (!newest || (Date.parse(builtAt) - Date.parse(newest)) / 86_400_000 <= QUIET_DAYS) return null;
  return karachiDate(new Date(newest));
}
