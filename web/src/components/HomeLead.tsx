"use client";
// The home page lead (owner, 2026-12-25: the old summary paragraph was bland). A live headline:
// how many Karachi feeders K-Electric's schedule has dark at this minute, the day as a curve with
// a "now" line, IESCO's announced maintenance day by day, and the visitor's own feeder. The counts
// come from the export at build (lib/homeLead.ts); only "now" is worked out in the browser. The
// day's sentence (export ask/digest.json, `roshni ask-prepared`: by the model, or by code when no
// model passed) is shown in English on its own day; otherwise a fixed one. Everything is a published schedule.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { HourLabel, useClock } from "@/components/Clock";
import { DateText } from "@/components/DateText";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { rich } from "@/i18n/rich";
import { windowStatus } from "@/lib/darkNow";
import { num } from "@/lib/format";
import { addDays, countAt, nextChange, peakOf, type KarachiDay, type MaintDay } from "@/lib/homeLead";
import { usePin } from "@/lib/pin";
import { karachiDate, karachiMinuteOfDay, parseHhmm, weekdayLabel } from "@/lib/time";
import { useExport } from "@/lib/useExport";

type Strings = { digest: Dictionary["digest"]; lead: Dictionary["lead"] };
type Digest = { date: string; text: string; narrated_by: string };

const DIGEST_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/v1/ask/digest.json`;
const DAYS = 7;

/** The current instant, each 20 s; null in the static HTML, which must not carry a build-time now. */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function HomeLead({
  ke,
  days,
  builtOn,
  locale,
  t,
}: {
  ke: KarachiDay | null;
  days: MaintDay[];
  /** Karachi date of the build: the first day shown until the browser's clock is known. */
  builtOn: string;
  locale: string;
  t: Strings;
}) {
  const now = useNow();
  const minute = now && karachiMinuteOfDay(now);
  const today = now ? karachiDate(now) : builtOn;
  const d = t.digest;
  const [digest, setDigest] = useState<Digest | null>(null);
  useEffect(() => {
    if (locale !== "en") return;
    fetch(DIGEST_URL)
      .then((r) => (r.ok ? (r.json() as Promise<Digest>) : null))
      .then((x) => x && x.date === karachiDate(new Date()) && x.text && setDigest(x))
      .catch(() => {});
  }, [locale]);

  const week = days.filter((x) => x.date >= today && x.date < addDays(today, DAYS));
  const first = week[0]?.date === today ? week[0] : undefined;
  const second = week.find((x) => x.date === addDays(today, 1));
  const maintLine = digest
    ? digest.text
    : !first
      ? d.maintNone
      : second
        ? fill(d.maintTwo, { today: first.feeders, tomorrow: second.feeders }, locale)
        : fill(d.maintOne, { today: first.feeders }, locale);

  return (
    <section aria-labelledby="digest" className="home-lead">
      {ke ? (
        <Karachi ke={ke} minute={minute} locale={locale} d={d} />
      ) : (
        <h2 id="digest" className="headline text-3xl sm:text-4xl">
          {d.title}
        </h2>
      )}
      <div className="home-lead-grid">
        <div>
          <h3 className="kicker">{d.iesco}</h3>
          <p className="home-lead-line">{maintLine}</p>
          {week.length > 0 && <WeekBars week={week} today={today} locale={locale} d={d} />}
          {first && first.shutdowns > 0 && (
            <p className="text-sm text-muted pt-2">
              <Link prefetch={false} href={`/${locale}/shutdowns/`} className="link">
                {fill(d.shutdowns, { n: first.shutdowns }, locale)}
              </Link>
            </p>
          )}
        </div>
        <Mine minute={minute} today={today} locale={locale} t={t} />
      </div>
      <details className="home-lead-how">
        <summary>{d.how}</summary>
        <p>
          {ke && fill(d.howKarachi, { total: ke.total, date: ke.effectiveFrom }, locale)} {d.howIesco}{" "}
          {digest?.narrated_by && fill(d.byModel, { m: digest.narrated_by }, locale)}
        </p>
      </details>
    </section>
  );
}

const W = 1440;
const H = 100;

function Karachi({
  ke,
  minute,
  locale,
  d,
}: {
  ke: KarachiDay;
  minute: number | null;
  locale: string;
  d: Dictionary["digest"];
}) {
  const clock = useClock();
  const plot = useRef<HTMLDivElement>(null);
  const [probe, setProbe] = useState<number | null>(null);
  const { steps, total } = ke;
  const peak = peakOf(steps);
  const y = (n: number) => H - (n / peak.count) * H;
  const big = (n: number) => <strong className="home-lead-n">{num(n, locale)}</strong>;
  const time = (m: number) => (
    <span dir="ltr" className="whitespace-nowrap tabular-nums">
      {clock(m)}
    </span>
  );

  const count = minute === null ? peak.count : countAt(steps, minute);
  const next = minute === null ? null : nextChange(steps, minute);
  const headline =
    minute === null
      ? rich(d.peakHeadline, { n: big(count), time: time(peak.start) })
      : count === 0
        ? d.noneNow
        : rich(d.now, { n: big(count) });
  const sub =
    next === null || next.kind === "peakNow"
      ? fill(d.peakNow, { total }, locale)
      : next.kind === "starts"
        ? rich(d.starts, { time: time(next.at) })
        : next.kind === "noneBy"
          ? rich(d.noneBy, { time: time(next.at) })
          : rich(d.peakAt, { time: time(next.at), n: num(peak.count, locale), total: num(total, locale) });

  let line = "";
  steps.forEach(([m, n], i) => {
    line += `${i ? "L" : "M"}${m} ${y(n)}L${steps[i + 1]?.[0] ?? W} ${y(n)}`;
  });
  // The longest stretch with no feeder scheduled, named on the curve when there is room for it.
  const quiet = steps
    .map(([m, n], i) => ({ start: m, end: steps[i + 1]?.[0] ?? W, n }))
    .filter((s) => s.n === 0 && s.end - s.start >= 180)
    .sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const at = probe ?? minute;
  const left = (m: number) => `${(m / W) * 100}%`;
  const move = (x: number) => {
    const box = plot.current!.getBoundingClientRect();
    setProbe(Math.min(W - 1, Math.max(0, Math.round(((x - box.left) / box.width) * W))));
  };

  return (
    <>
      <p className="kicker">{fill(d.karachi, { date: ke.effectiveFrom }, locale)}</p>
      <h2 id="digest" className="headline home-lead-headline">
        {headline}
      </h2>
      <p className="home-lead-sub">{sub}</p>
      <figure dir="ltr" className="home-lead-chart">
        <div
          ref={plot}
          className="home-lead-plot"
          role="img"
          aria-label={fill(d.chart, { n: peak.count, total, start: clock(peak.start), end: clock(peak.end % 1440) }, locale)}
          onPointerMove={(e) => move(e.clientX)}
          onPointerDown={(e) => move(e.clientX)}
          onPointerLeave={() => setProbe(null)}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={`${line}V${H}H0Z`} className="home-lead-fill" />
            <path d={line} className="home-lead-stroke" vectorEffect="non-scaling-stroke" />
          </svg>
          {quiet && (
            <span dir="auto" className="home-lead-quiet" style={{ left: left((quiet.start + quiet.end) / 2) }}>
              {d.quiet}
            </span>
          )}
          {at !== null && (
            <span className={`home-lead-now${probe !== null ? " is-probe" : ""}`} style={{ left: left(at) }}>
              <span className="home-lead-dot" style={{ top: `${y(countAt(steps, at))}%` }} />
              <span className="home-lead-tag" style={{ transform: `translateX(-${(at / W) * 100}%)` }}>
                {clock(at)} · {num(countAt(steps, at), locale)}
              </span>
            </span>
          )}
        </div>
        <div aria-hidden="true" className="home-lead-axis">
          {[0, 6, 12, 18, 24].map((h) => (
            <span key={h} style={{ left: left(h * 60), transform: `translateX(-${(h / 24) * 100}%)` }}>
              <HourLabel hour={h} />
            </span>
          ))}
        </div>
      </figure>
      <p className="text-sm text-muted">
        {d.hoursIntro}{" "}
        {ke.hours.map((x, i) => (
          <span key={x.h}>
            {i > 0 && " · "}
            {fill(d.hours, { h: x.h, n: x.n }, locale)}
          </span>
        ))}
      </p>
    </>
  );
}

function WeekBars({
  week,
  today,
  locale,
  d,
}: {
  week: MaintDay[];
  today: string;
  locale: string;
  d: Dictionary["digest"];
}) {
  const max = Math.max(1, ...week.map((x) => x.feeders));
  return (
    <ol className="home-lead-week" aria-label={d.week}>
      {week.map((x) => (
        <li key={x.date} className={x.date === today ? "is-today" : ""}>
          <span className="tabular-nums">{num(x.feeders, locale)}</span>
          <span aria-hidden="true" className="home-lead-bar" style={{ blockSize: `${(x.feeders / max) * 4}rem` }} />
          <span>{x.date === today ? d.today : weekdayLabel(x.date, locale)}</span>
        </li>
      ))}
    </ol>
  );
}

/** The pinned feeder's current or next scheduled window, or the way to find and pin one. */
function Mine({ minute, today, locale, t }: { minute: number | null; today: string; locale: string; t: Strings }) {
  const clock = useClock();
  const pin = usePin();
  // Both documents are already loaded by the "dark now" section of this page (shared fetches).
  const state = useExport(["feeders", "dark_profiles"] as const);
  const maint = useExport(["maintenance_upcoming"] as const);
  const { digest: d, lead } = t;
  const feeder = state.status === "ready" ? state.data.feeders.data.find((f) => f.feeder_id === pin) : undefined;

  let line = null;
  if (feeder && minute !== null && state.status === "ready") {
    const name = <bdi>{feeder.name}</bdi>;
    const time = (m: number) => (
      <span dir="ltr" className="mark tabular-nums whitespace-nowrap">
        {clock(m % 1440)}
      </span>
    );
    const profile = state.data.dark_profiles.data.find((p) => p.feeder_id === pin);
    if (profile && profile.effective_from > today) {
      line = rich(lead.notYet, { name, date: <DateText iso={profile.effective_from} locale={locale} /> });
    } else if (feeder.source === "kelectric") {
      const s = windowStatus(
        (profile?.daily_windows ?? []).map((w) => ({ start: w.start_min, end: w.end_min })),
        minute,
      );
      line = !s
        ? rich(lead.none, { name })
        : s.active
          ? rich(lead.darkNow, { name, end: time(s.end) })
          : rich(lead.next, { name, start: time(s.start) });
    } else if (maint.status === "ready") {
      // IESCO does not say which load-shedding level is in force: its dated maintenance only.
      const next = maint.data.maintenance_upcoming.data
        .filter(
          (w) =>
            w.feeder_id === pin &&
            (w.outage_date > today || (w.outage_date === today && parseHhmm(w.end_local) > minute)),
        )
        .sort((a, b) => a.start_utc.localeCompare(b.start_utc))[0];
      line = !next
        ? rich(lead.maintNone, { name })
        : next.outage_date === today && parseHhmm(next.start_local) <= minute
          ? rich(lead.maintNow, { name, end: time(parseHhmm(next.end_local)) })
          : rich(next.outage_date === today ? lead.maintNextToday : lead.maintNext, {
              name,
              date: <DateText iso={next.outage_date} locale={locale} />,
              start: time(parseHhmm(next.start_local)),
              end: time(parseHhmm(next.end_local)),
            });
    }
  }
  return (
    <div>
      <h3 className="kicker">{lead.kicker}</h3>
      <p className="home-lead-line">{line ?? d.mine}</p>
      <Link prefetch={false} href={`/${locale}/my-feeder/`} className="home-lead-cta">
        {feeder ? d.open : d.find}
      </Link>
    </div>
  );
}
