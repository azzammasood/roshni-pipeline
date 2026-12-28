// The home page lead (owner, 2026-12-26): one sentence about Pakistan as a whole, one text style,
// the hours marked in yellow. The number is computed from the NEPRA figures in the export
// (lib/nationalAverage.ts); its year, source and basis stand under the grid (NationalPanel).
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { rich } from "@/i18n/rich";
import { num } from "@/lib/format";
import { nationalAverage } from "@/lib/nationalAverage";
import type { National } from "@/types/v1";

export function HomeLead({
  series,
  locale,
  t,
}: {
  series: National["series"];
  locale: string;
  t: Dictionary["homeLead"];
}) {
  const average = nationalAverage(series);
  if (!average) return null; // no NEPRA rows in this build: say nothing, never guess
  return (
    <h1 className="headline home-lead">
      {rich(t.sentence, {
        hours: <span className="home-lead-mark">{fill(t.hours, { n: num(average.hours, locale) }, locale)}</span>,
      })}
    </h1>
  );
}
