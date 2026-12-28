import type { Metadata } from "next";
import { CrowdEvents } from "@/components/CrowdEvents";
import { DateText } from "@/components/DateText";
import { HowMeasured } from "@/components/HowMeasured";
import { ExportText } from "@/components/ExportText";
import { ScrollRegion } from "@/components/ScrollRegion";
import { fill, fromExport } from "@/i18n/dictionaries";
import { loadDocument } from "@/lib/data";
import { num } from "@/lib/format";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({ params }: PageProps<"/[lang]/reports">): Promise<Metadata> {
  return { title: (await resolveLocale(params)).dict.crowd.pageTitle };
}

const DAYS_SHOWN = 30;

/** Outage reports from people (owner, 2026-12-21): the rules, live possible large-scale
 *  outages with their timelines (from the Worker), and daily counts from the daily publish. */
export default async function Reports({ params }: PageProps<"/[lang]/reports">) {
  const { locale, dict } = await resolveLocale(params);
  const t = dict.crowd;
  const doc = await loadDocument("crowd");
  const r = doc.data.rules;
  const b = r.big_outage;
  const n = (v: number) => num(v, locale);
  const refused = new Map<string, number>();
  for (const x of doc.data.rejected) refused.set(x.report_date, (refused.get(x.report_date) ?? 0) + x.rejected);
  const days = [...doc.data.daily].reverse().slice(0, DAYS_SHOWN);

  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <p className="kicker">{t.kicker}</p>
        <h1 className="headline text-4xl sm:text-6xl">{t.pageTitle}</h1>
        <p className="max-w-prose">{t.pageIntro}</p>
        <p className="text-sm text-muted">
          <ExportText value={fromExport(doc.label, locale)} />
        </p>
      </header>

      <section aria-labelledby="events" className="rule pt-4 space-y-4">
        <h2 id="events" className="headline text-3xl">
          {t.eventsTitle}
        </h2>
        <CrowdEvents locale={locale} t={t} />
      </section>

      <section aria-labelledby="rules" className="rule pt-4 space-y-3">
        <h2 id="rules" className="headline text-3xl">
          {t.rulesTitle}
        </h2>
        <HowMeasured label={t.howCounted}>
        <ul className="list-disc ps-5 space-y-2">
          <li>{fill(t.ruleUnscheduled, { n: n(r.unscheduled_threshold), m: n(r.unscheduled_window_min) }, locale)}</li>
          <li>{fill(t.ruleLimit, { m: n(r.per_person_feeder_min), s: n(r.site_per_minute) }, locale)}</li>
          <li>
            {fill(
              t.ruleBig,
              {
                w: n(b.window_min),
                f: n(b.min_feeders),
                c: n(b.min_cities),
                p: n(b.min_feeders_per_city),
                hb: n(r.news.hours_before),
                ha: n(r.news.hours_after),
              },
              locale,
            )}
          </li>
          <li>{fill(t.ruleKeep, { d: n(r.keep_reports_days) }, locale)}</li>
        </ul>
        </HowMeasured>
      </section>

      <section aria-labelledby="daily" className="rule pt-4 space-y-3">
        <h2 id="daily" className="headline text-3xl">
          {t.dailyTitle}
        </h2>
        <p className="text-sm max-w-prose">{t.dailyNote}</p>
        {days.length === 0 ? (
          <p>{t.dailyNone}</p>
        ) : (
          <ScrollRegion label={t.dailyTitle}>
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">{t.colDate}</th>
                  <th scope="col">{t.colFeeders}</th>
                  <th scope="col">{t.colOff}</th>
                  <th scope="col">{t.colBack}</th>
                  <th scope="col">{t.colLow}</th>
                  <th scope="col">{t.colRefused}</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d.report_date}>
                    <th scope="row" className="font-normal whitespace-nowrap tabular-nums">
                      <DateText iso={d.report_date} locale={locale} />
                    </th>
                    <td className="tabular-nums">{n(d.feeders_reporting)}</td>
                    <td className="tabular-nums">{n(d.off_reports)}</td>
                    <td className="tabular-nums">{n(d.back_reports)}</td>
                    <td className="tabular-nums">{n(d.low_reports)}</td>
                    <td className="tabular-nums">{n(refused.get(d.report_date) ?? d.rejected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        )}
      </section>
    </article>
  );
}
