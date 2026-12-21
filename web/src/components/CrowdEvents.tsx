"use client";
// Possible large-scale outages from crowd reports (Worker GET /v1/reports/events, code rules in
// config/crowd.yml): for each flagged event, its cities, the headline second signal, and the
// reports by area and by minute, so one can see which areas reported power off first and when
// power came back. Describes reports only; claims no cause and no confirmation.
import { useEffect, useState } from "react";
import { Stamp } from "@/components/Clock";
import { ScrollRegion } from "@/components/ScrollRegion";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { type CrowdEvent, REPORTS_ON, fetchEvents } from "@/lib/crowd";
import { num } from "@/lib/format";
import { circleName, ibcName } from "@/lib/names";

type T = Dictionary["crowd"];

export const cityLabel = (city: string, t: T) => (city === "karachi" ? t.karachi : (circleName(city) ?? city));
export const areaLabel = (area: string, t: T) => (area === "unknown" ? t.unknownArea : ibcName(area));

export function CrowdEvents({ locale, t }: { locale: string; t: T }) {
  const [events, setEvents] = useState<CrowdEvent[] | null | undefined>(undefined);
  useEffect(() => {
    if (REPORTS_ON) void fetchEvents().then(setEvents);
  }, []);
  if (!REPORTS_ON) return <p className="text-muted">{t.eventsOff}</p>;
  if (events === undefined) return <p className="text-muted">{t.eventsLoading}</p>;
  if (events === null) return <p>{t.eventsError}</p>;
  if (events.length === 0) return <p>{t.eventsNone}</p>;
  return (
    <div className="space-y-10">
      {events.map((e) => (
        <Event key={e.id} e={e} locale={locale} t={t} />
      ))}
    </div>
  );
}

function Event({ e, locale, t }: { e: CrowdEvent; locale: string; t: T }) {
  const n = (v: number) => num(v, locale);
  const id = `event-${e.id.replace(/[^0-9]/g, "")}`;
  return (
    <article aria-labelledby={id} className="rule pt-3 space-y-3">
      <p className="kicker flex flex-wrap gap-x-2">
        <span>{t.flag}</span>
        {e.ongoing && (
          <>
            <span aria-hidden="true">·</span>
            <span>{t.ongoing}</span>
          </>
        )}
      </p>
      <h3 id={id} className="headline text-2xl">
        <Stamp iso={e.start} locale={locale} />
      </h3>
      <p>{fill(t.eventSummary, { f: n(e.feeders), c: n(e.cities.length), n: n(e.reports) }, locale)}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {e.cities.map((c) => (
          <li key={c.city}>
            <bdi>{cityLabel(c.city, t)}</bdi>: <span className="tabular-nums">{n(c.feeders)}</span> {t.colFeeders}
          </li>
        ))}
      </ul>
      <p className="text-sm">
        {t.firstLast}: <Stamp iso={e.start} locale={locale} /> · {t.lastOff}: <Stamp iso={e.last_off} locale={locale} />
      </p>
      <p className="text-sm text-muted max-w-prose">{t.noCause}</p>

      <h4 className="kicker">{t.newsTitle}</h4>
      {e.news.length === 0 ? (
        <p className="text-sm">{t.newsNone}</p>
      ) : (
        <ul className="text-sm space-y-1">
          {e.news.map((h) => (
            <li key={h.link}>
              <a href={h.link} className="link" rel="noopener noreferrer" lang="en" dir="ltr">
                {h.title}
              </a>{" "}
              <span className="text-muted">
                ({h.outlet}
                {h.published_at && (
                  <>
                    , <Stamp iso={h.published_at} locale={locale} />
                  </>
                )}
                )
              </span>
            </li>
          ))}
        </ul>
      )}

      <h4 className="kicker">{t.byArea}</h4>
      <ScrollRegion label={t.byArea}>
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t.colArea}</th>
              <th scope="col">{t.colCity}</th>
              <th scope="col">{t.colFeeders}</th>
              <th scope="col">{t.colFirstOff}</th>
              <th scope="col">{t.colFirstBack}</th>
              <th scope="col">{t.colOff}</th>
              <th scope="col">{t.colBack}</th>
              <th scope="col">{t.colLow}</th>
            </tr>
          </thead>
          <tbody>
            {e.areas.map((a) => (
              <tr key={`${a.city}|${a.area}`}>
                <th scope="row" className="font-normal">
                  <bdi>{areaLabel(a.area, t)}</bdi>
                </th>
                <td>
                  <bdi>{cityLabel(a.city, t)}</bdi>
                </td>
                <td className="tabular-nums">{n(a.feeders)}</td>
                <td className="whitespace-nowrap">{a.first_off ? <Stamp iso={a.first_off} locale={locale} /> : "–"}</td>
                <td className="whitespace-nowrap">{a.first_back ? <Stamp iso={a.first_back} locale={locale} /> : "–"}</td>
                <td className="tabular-nums">{n(a.off)}</td>
                <td className="tabular-nums">{n(a.back)}</td>
                <td className="tabular-nums">{n(a.low)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>

      <details>
        <summary className="link cursor-pointer text-sm">{t.byMinute}</summary>
        <ScrollRegion label={t.byMinute}>
          <table className="data mt-2">
            <thead>
              <tr>
                <th scope="col">{t.colMinute}</th>
                <th scope="col">{t.colOff}</th>
                <th scope="col">{t.colBack}</th>
                <th scope="col">{t.colLow}</th>
              </tr>
            </thead>
            <tbody>
              {e.timeline.map((r) => (
                <tr key={r.minute}>
                  <th scope="row" className="font-normal whitespace-nowrap">
                    <Stamp iso={r.minute} locale={locale} />
                  </th>
                  <td className="tabular-nums">{n(r.off)}</td>
                  <td className="tabular-nums">{n(r.back)}</td>
                  <td className="tabular-nums">{n(r.low)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </details>
    </article>
  );
}
