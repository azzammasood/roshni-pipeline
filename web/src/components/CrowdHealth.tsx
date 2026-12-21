"use client";
// /health/: crowd outage reports the Worker accepted and refused (GET /v1/reports/stats), per
// Pakistan day, with refusals by reason. Counts only: no feeder, person or time of day.
import Link from "next/link";
import { useEffect, useState } from "react";
import { DateText } from "@/components/DateText";
import { ScrollRegion } from "@/components/ScrollRegion";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { type ReportStatsDay, fetchReportStats } from "@/lib/crowd";
import { num } from "@/lib/format";

type T = Dictionary["crowd"];
const DAYS_SHOWN = 14;

export function CrowdHealth({ locale, t }: { locale: string; t: T }) {
  const [days, setDays] = useState<ReportStatsDay[] | null | undefined>(undefined);
  useEffect(() => {
    void fetchReportStats().then(setDays);
  }, []);
  const n = (v: number) => num(v, locale);
  if (days === undefined) return <p className="text-muted">{t.healthLoading}</p>;
  if (days === null) return <p>{t.healthOff}</p>;
  const reasons = new Map<string, number>();
  for (const d of days) for (const [k, v] of Object.entries(d.rejected)) reasons.set(k, (reasons.get(k) ?? 0) + v);
  const refused = (d: ReportStatsDay) => Object.values(d.rejected).reduce((a, b) => a + b, 0);
  const recent = [...days].reverse().slice(0, DAYS_SHOWN);
  const reasonText = (k: string) => t.reasons[k as keyof T["reasons"]] ?? k;

  return (
    <div className="space-y-4">
      <p className="text-sm max-w-prose">
        {fill(t.healthNote, { d: n(days.length) }, locale)}{" "}
        <Link prefetch={false} href={`/${locale}/reports/`} className="link">
          {t.more}
        </Link>
      </p>
      {recent.length === 0 ? (
        <p className="text-sm">{t.dailyNone}</p>
      ) : (
        <ScrollRegion label={t.healthTitle}>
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
              {recent.map((d) => (
                <tr key={d.date}>
                  <th scope="row" className="font-normal whitespace-nowrap tabular-nums">
                    <DateText iso={d.date} locale={locale} />
                  </th>
                  <td className="tabular-nums">{n(d.feeders)}</td>
                  <td className="tabular-nums">{n(d.off)}</td>
                  <td className="tabular-nums">{n(d.back)}</td>
                  <td className="tabular-nums">{n(d.low)}</td>
                  <td className="tabular-nums">{n(refused(d))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
      <h4 className="kicker">{t.refusedTitle}</h4>
      {reasons.size === 0 ? (
        <p className="text-sm">{t.refusedNone}</p>
      ) : (
        <ul className="text-sm space-y-1">
          {[...reasons].sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <li key={k}>
              {reasonText(k)}: <span className="tabular-nums">{n(v)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
