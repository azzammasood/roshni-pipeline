// Pakistan's average load shedding for the home page sentence: the simple mean of the hours a day
// the distribution companies reported to NEPRA, each company counted once whatever its size.
// Reported figures, not measurements; the note under the company grid says so.
import type { National } from "@/types/v1";

export interface NationalAverage {
  year: string;
  /** Hours a day, rounded to one decimal. */
  hours: number;
  companies: number;
}

/** The newest fiscal year that every company reported; a half-filled year would move the mean. */
export function nationalAverage(series: National["series"]): NationalAverage | null {
  const years = new Map<string, number[]>();
  for (const s of series)
    years.set(s.fiscal_year, [...(years.get(s.fiscal_year) ?? []), s.reported_hours_per_day]);
  const full = Math.max(0, ...[...years.values()].map((v) => v.length));
  const year = [...years.keys()].filter((y) => years.get(y)!.length === full).sort().at(-1);
  if (!year) return null;
  const hours = years.get(year)!;
  return {
    year,
    hours: Math.round((hours.reduce((a, b) => a + b, 0) / full) * 10) / 10,
    companies: full,
  };
}
