import type { Metadata } from "next";
import { MaintenancePanel } from "@/components/MaintenancePanel";
import { MonthlyPanel } from "@/components/MonthlyPanel";
import { ShutdownNotices } from "@/components/ShutdownNotices";
import { ShutdownTable } from "@/components/ShutdownTable";
import { fill } from "@/i18n/dictionaries";
import { loadDocument } from "@/lib/data";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/shutdowns">): Promise<Metadata> {
  return { title: (await resolveLocale(params)).dict.shutdowns.title };
}

export default async function Shutdowns({ params }: PageProps<"/[lang]/shutdowns">) {
  const { locale, dict } = await resolveLocale(params);
  const rows = (await loadDocument("planned_shutdowns")).data;
  const dates = rows.map((r) => r.outage_date).sort();
  const { shutdowns, common, matchState, feeder, match } = dict;
  const national = (await loadDocument("national")).data;
  // Announced maintenance per date (GSO repeats of a circle's window once), so "today" can point to
  // it when the press releases list nothing. Small: one entry per date.
  const maintDays: Record<string, { windows: number; feeders: number }> = {};
  const seen = new Map<string, Set<string>>();
  for (const w of (await loadDocument("maintenance")).data) {
    if (w.repeats_circle_window) continue;
    const d = (maintDays[w.outage_date] ??= { windows: 0, feeders: 0 });
    d.windows += 1;
    const f = seen.get(w.outage_date) ?? new Set<string>();
    f.add(w.feeder_code ?? w.feeder_name_as_printed ?? "");
    seen.set(w.outage_date, f);
    d.feeders = f.size;
  }
  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <p className="kicker">{shutdowns.kicker}</p>
        <h1 className="headline text-4xl sm:text-6xl">{shutdowns.title}</h1>
        <p className="max-w-prose text-lg">{shutdowns.intro}</p>
        {rows.length > 0 && (
          <p className="text-sm text-muted">
            {fill(shutdowns.count, { n: rows.length, from: dates[0], to: dates.at(-1)! }, locale)}
          </p>
        )}
      </section>
      <ShutdownNotices locale={locale} maintDays={maintDays} t={{ shutdowns, matchState }} />
      <div className="rule pt-4">
        <MaintenancePanel data={national} locale={locale} t={dict.maintenance} />
      </div>
      {/* Moved from the home page (owner, 2026-12-03): Roshni's own monthly totals. */}
      <div className="rule pt-4 scroll-mt-4">
        <MonthlyPanel data={national} locale={locale} t={dict.monthly} />
      </div>
      <section aria-labelledby="all-shutdowns" className="rule pt-4 space-y-4">
        <h2 id="all-shutdowns" className="headline text-3xl">
          {shutdowns.tableTitle}
        </h2>
        <ShutdownTable locale={locale} t={{ shutdowns, common, matchState, feeder, match }} />
      </section>
    </div>
  );
}
