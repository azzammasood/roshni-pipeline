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
import { namedPlace, placeMatches } from "@/lib/ask/place";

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
  const feeder = pin ? scheduled.find((f) => f.feeder_id === pin) : undefined;
  const profile = feeder ? ready?.dark_profiles.data.find((p) => p.feeder_id === feeder.feeder_id) : undefined;
  const today = now ? karachiDate(now) : null;
  const place = useMemo(() => (ready && question ? namedPlace(question, scheduled) : null), [ready, question, scheduled]);
  const otherPlace = place && (!feeder || !placeMatches(place, feeder)) ? place : null;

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
    otherPlace ? fill(t.mineStepPlace, { place: otherPlace.label }, locale) : feeder ? fill(t.mineStep2, { f: feeder.name }, locale) : t.mineStep2None,
    otherPlace ? t.mineStep3Place : t.mineStep3,
  ];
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
        {otherPlace ? t.mineRoutePlace : t.mineRoute}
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
      ) : step < 3 ? null : otherPlace ? (
        <>
          <p className="max-w-prose" id="ask-lead">
            {feeder
              ? fill(t.minePlaceOther, { place: otherPlace.label, f: feeder.name }, locale)
              : fill(t.minePlaceNoPin, { place: otherPlace.label }, locale)}
          </p>
          {onAskAi && (
            <p>
              <button type="button" className="link font-semibold" onClick={() => onAskAi(question)}>
                {fill(t.minePlaceAi, { place: otherPlace.label }, locale)}
              </button>
            </p>
          )}
          <FeederFinder feeders={scheduled} locale={locale} t={lt} heading="h2" initial={otherPlace.term} key={otherPlace.term} />
        </>
      ) : feeder ? (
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
