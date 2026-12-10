"use client";
// Ask Roshni's answer to "Will I get load shedding today?" (lib/ask/intent.ts): the pinned
// feeder's lead from the site's own schedule engine, the same component as My feeder, or the
// feeder finder when nothing is pinned. No language model and no question from the quota.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { IescoLevel } from "@/lib/darkNow";
import { usePin } from "@/lib/pin";
import { karachiDate, karachiMinuteOfDay } from "@/lib/time";
import { useExport } from "@/lib/useExport";
import { FeederFinder, PinnedFeeder, type LeadStrings } from "@/components/PinnedFeeder";
import { fill } from "@/i18n/fill";
import { feedersIn, namedPlace, placeMatches } from "@/lib/ask/place";

const reduceMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function AskMySchedule({
  locale,
  t,
  lt,
  question = "",
  onAskAi,
}: {
  locale: string;
  t: Dictionary["ask"];
  lt: LeadStrings;
  /** The question asked: a place it names that is not the pinned feeder's is not answered here. */
  question?: string;
  onAskAi?: (q: string) => void;
}) {
  const state = useExport(["feeders", "dark_profiles"] as const);
  const maint = useExport(["maintenance_upcoming"] as const);
  const pin = usePin();
  const [now, setNow] = useState<Date | null>(null);
  const [level, setLevel] = useState<IescoLevel | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const ready = state.status === "ready" ? state.data : null;
  const scheduled = useMemo(() => ready?.feeders.data.filter((f) => f.has_schedule) ?? [], [ready]);
  const pinnedFeeder = pin ? scheduled.find((f) => f.feeder_id === pin) : undefined;
  const today = now ? karachiDate(now) : null;
  // A place the question names wins over the pin (owner, 2026-12-10): one feeder is answered
  // here without changing the pin; an area of many feeders goes to the AI, which answers about
  // the whole area from the data. No place named: the pinned feeder.
  const place = useMemo(() => (ready && question ? namedPlace(question, scheduled) : null), [ready, question, scheduled]);
  const inPlace = useMemo(() => (place ? feedersIn(place, scheduled) : []), [place, scheduled]);
  const pinnedFits = !!(place && pinnedFeeder && placeMatches(place, pinnedFeeder));
  const area = place && !pinnedFits && inPlace.length > 1 ? place : null;
  const named = place && !pinnedFits && inPlace.length === 1 ? inPlace[0] : undefined;
  const feeder = area ? undefined : (named ?? pinnedFeeder);
  const otherPlace = area;
  const profile = feeder ? ready?.dark_profiles.data.find((p) => p.feeder_id === feeder.feeder_id) : undefined;

  // The three steps light in turn (about a second; at once with reduced motion), then the answer.
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!ready || !today) return;
    // A new question remounts this component (key in AskPanel), so the steps start from 0.
    const gap = reduceMotion() ? 0 : 350;
    const ids = [1, 2, 3].map((s) => window.setTimeout(() => setStep(s), s * gap));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [ready, today === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const steps = [
    t.mineStep1,
    area
      ? fill(t.mineStepArea, { place: area.label, n: inPlace.length }, locale)
      : named
        ? fill(t.mineStepNamed, { f: named.name }, locale)
        : feeder
          ? fill(t.mineStep2, { f: feeder.name }, locale)
          : t.mineStep2None,
    area ? t.mineStep3Area : t.mineStep3,
  ];
  // An area: once the steps have shown, the question goes to the AI (its own steps follow).
  useEffect(() => {
    if (area && step >= 3 && onAskAi) onAskAi(question);
  }, [area, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const maintenance = useMemo(
    () =>
      feeder && today && maint.status === "ready"
        ? maint.data.maintenance_upcoming.data
            .filter((w) => w.feeder_id === feeder.feeder_id && !w.repeats_circle_window && w.outage_date >= today)
            .sort((a, b) => (a.outage_date + a.start_local).localeCompare(b.outage_date + b.start_local))
        : undefined,
    [feeder, today, maint],
  );

  return (
    <section aria-labelledby="ask-lead" className="ask-mine space-y-4">
      <p className="ask-route">
        <span className="ask-route-lamp" aria-hidden="true" />
        {named || area ? t.mineRoutePlace : t.mineRoute}
      </p>
      {ready && today && (
        <ol className="ask-mine-steps" aria-label={t.mineStepsLabel}>
          {steps.map((s, i) => (
            <li key={i} className={step > i ? "is-done" : step === i ? "is-active" : undefined}>
              <span className="ask-mine-lamp" aria-hidden="true" />
              {s}
            </li>
          ))}
        </ol>
      )}
      {!ready || !today ? (
        <p className="text-muted" id="ask-lead">
          {state.status === "error" ? lt.common.loadError : lt.common.loading}
        </p>
      ) : step < 3 || otherPlace ? null : feeder ? (
        <>
          <PinnedFeeder
            feeders={scheduled}
            feeder={feeder}
            profile={profile}
            minute={karachiMinuteOfDay(now!)}
            today={today}
            level={level}
            onLevel={setLevel}
            maintenance={maintenance}
            locale={locale}
            t={lt}
            heading="h2"
            pinned={!named}
          />
          <p className="text-sm">
            <Link prefetch={false} href={`/${locale}/my-feeder/`} className="link">
              {t.mineMore}
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="max-w-prose">{t.mineNoPin}</p>
          <FeederFinder feeders={scheduled} locale={locale} t={lt} heading="h2" />
        </>
      )}
    </section>
  );
}
