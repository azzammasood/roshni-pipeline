"use client";
// "My feeder" lead story: the visitor's pinned feeder (kept in this browser), its scheduled-dark
// window now or next, and its day as a power line. Without a pin, the page is a feeder finder.
// IESCO is a scenario playbook: the lead never says which level is in force; the visitor picks one.
// Until they do, an IESCO feeder's lead is its announced maintenance (IESCO's dated schedule).
import { searchItems, searchText } from "@/lib/search";
import { nearArea } from "@/lib/searchAreas";
import { searchAliases } from "@/lib/searchAliases";
import { DateText } from "@/components/DateText";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { rich } from "@/i18n/rich";
import { IESCO_LEVELS, windowStatus, type IescoLevel } from "@/lib/darkNow";
import { circleName, ibcName } from "@/lib/names";
import { setPin } from "@/lib/pin";
import { feederHref } from "@/lib/urls";
import { parseHhmm } from "@/lib/time";
import { hourWindows } from "@/lib/windows";
import type { DarkProfile, Feeder, MaintenanceSlot } from "@/types/v1";
import { useClock } from "@/components/Clock";
import { PowerLine } from "@/components/PowerLine";
import { BulbArt } from "@/components/Bulb";
import { SharePanel } from "@/components/SharePanel";

export type LeadStrings = Pick<Dictionary, "lead" | "common" | "sources">;

const areaOf = (f: Feeder) =>
  f.ibc ? ibcName(f.ibc) : f.circle ? circleName(f.circle) : f.grid;

/** The lead is the page's h1 on its own pages, an h2 (smaller) inside Ask Roshni's answer. */
const headingOf = (h: "h1" | "h2") =>
  h === "h1"
    ? (["h1", "lead", "text-[2.1rem] sm:text-5xl"] as const)
    : (["h2", "ask-lead", "text-3xl sm:text-4xl"] as const);

export function duration(
  minutes: number,
  t: LeadStrings["lead"],
  locale: string,
) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? fill(t.hours, { h, m }, locale) : fill(t.minutes, { m }, locale);
}

export function PinnedFeeder({
  feeders,
  feeder,
  profile,
  minute,
  today,
  level,
  onLevel,
  maintenance,
  locale,
  t,
  heading = "h1",
  pinned = true,
}: {
  feeders: Feeder[];
  feeder: Feeder;
  profile: DarkProfile | undefined;
  minute: number;
  today: string;
  level: IescoLevel | null;
  onLevel: (n: IescoLevel) => void;
  /** This feeder's announced maintenance from today on, sorted; undefined while it loads. */
  maintenance?: MaintenanceSlot[];
  locale: string;
  t: LeadStrings;
  /** h2 when the lead sits inside another page (Ask Roshni). */
  heading?: "h1" | "h2";
  /** False for a feeder shown without being pinned: offers "Pin" instead of change/unpin. */
  pinned?: boolean;
}) {
  const [H, hid, big] = headingOf(heading);
  const clock = useClock();
  const [finding, setFinding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [lit, setLit] = useState<number | null>(null);
  const { lead } = t;
  const iesco = feeder.source === "iesco";
  const windows = iesco
    ? level !== null && profile?.scenario_levels?.[String(level)]
      ? hourWindows(profile.scenario_levels[String(level)])
      : null
    : (profile?.daily_windows?.map((w) => ({
        start: w.start_min,
        end: w.end_min,
      })) ?? []);
  const notYet = profile && profile.effective_from > today;
  const status = windows && !notYet ? windowStatus(windows, minute) : null;
  const name = <bdi>{feeder.name}</bdi>;
  // No level chosen for an IESCO feeder: lead with its announced maintenance instead.
  const maintLead =
    iesco && level === null && !notYet && maintenance !== undefined;
  const maintNow = maintLead
    ? maintenance.find(
        (w) =>
          w.outage_date === today &&
          parseHhmm(w.start_local) <= minute &&
          minute < parseHhmm(w.end_local),
      )
    : undefined;
  const maintNext = maintLead
    ? maintenance.find(
        (w) =>
          w.outage_date > today ||
          (w.outage_date === today && parseHhmm(w.start_local) > minute),
      )
    : undefined;
  const time = (m: number) => (
    <span dir="ltr" className="mark tabular-nums whitespace-nowrap">
      {clock(m % 1440)}
    </span>
  );
  const match =
    feeder.schedule_match_confidence === null ||
    feeder.schedule_match_method === "exact"
      ? t.common.exact
      : fill(
          t.common.confidence,
          { pct: Math.round(feeder.schedule_match_confidence * 100) },
          locale,
        );

  if (finding)
    return (
      <FeederFinder
        feeders={feeders}
        locale={locale}
        t={t}
        onDone={() => setFinding(false)}
      />
    );

  return (
    <section aria-labelledby={hid} className="lead-reveal space-y-3">
      <p className="kicker flex flex-wrap gap-x-2">
        <span>{lead.kicker}</span>
        <span aria-hidden="true">·</span>
        <span>{t.sources[feeder.source]}</span>
        {areaOf(feeder) && (
          <>
            <span aria-hidden="true">·</span>
            <bdi>{areaOf(feeder)}</bdi>
          </>
        )}
        {!iesco && (
          <>
            <span aria-hidden="true">·</span>
            <span>{match}</span>
          </>
        )}
      </p>

      {iesco && (
        <div className="space-y-2">
          <p className="text-sm max-w-prose">{lead.chooseLevel}</p>
          <div
            role="group"
            aria-label={lead.levelGroup}
            className="flex flex-wrap gap-1.5"
          >
            {IESCO_LEVELS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={level === n}
                onClick={() => onLevel(n)}
                className={`chip px-2 py-0.5 ${level === n ? "bg-ink text-bg" : "hover:bg-surface"}`}
              >
                {fill(lead.levelChip, { n }, locale)}
              </button>
            ))}
          </div>
        </div>
      )}

      <H id={hid} className={`headline ${big} max-w-3xl`}>
        {iesco && level !== null && !notYet && (
          <span className="block kicker text-signal mb-2">
            {fill(lead.ifLevel, { n: level }, locale)}
          </span>
        )}
        {notYet
          ? rich(lead.notYet, {
              name,
              date: <DateText iso={profile!.effective_from} locale={locale} />,
            })
          : maintNow
            ? rich(lead.maintNow, {
                name,
                end: time(parseHhmm(maintNow.end_local)),
              })
            : maintNext
              ? rich(
                  maintNext.outage_date === today
                    ? lead.maintNextToday
                    : lead.maintNext,
                  {
                    name,
                    date: (
                      <DateText
                        iso={maintNext.outage_date}
                        locale={locale}
                        className="mark tabular-nums whitespace-nowrap"
                      />
                    ),
                    start: time(parseHhmm(maintNext.start_local)),
                    end: time(parseHhmm(maintNext.end_local)),
                  },
                )
              : maintLead
                ? rich(lead.maintNone, { name })
                : iesco && level === null
                  ? rich(lead.pickLevel, { name })
                  : !status
                    ? rich(lead.none, { name })
                    : status.active
                      ? rich(lead.darkNow, { name, end: time(status.end) })
                      : rich(lead.next, { name, start: time(status.start) })}
      </H>
      {maintLead && (
        <p className="text-sm text-muted max-w-prose">{lead.maintNote}</p>
      )}
      {status && (
        <p className="text-lg text-muted">
          {status.active
            ? fill(
                lead.darkLeft,
                { left: duration(status.minutesUntil, lead, locale) },
                locale,
              )
            : rich(lead.nextLeft, {
                left: duration(status.minutesUntil, lead, locale),
                end: <span dir="ltr">{clock(status.end % 1440)}</span>,
              })}
        </p>
      )}

      {windows && !notYet && (
        <div className="pt-2">
          <div className="line-draw">
            <PowerLine
              windows={windows}
              now={minute}
              label={lead.strip}
              active={lit}
              onActive={setLit}
              tip={(i) =>
                fill(
                  lead.windowTip,
                  {
                    start: clock(windows[i].start),
                    end: clock(windows[i].end % 1440),
                  },
                  locale,
                )
              }
            />
          </div>
          <div className="space-y-2 pt-2">
            <h2 className="kicker">{lead.windows}</h2>
            {windows.length === 0 ? (
              <p>{t.common.none}</p>
            ) : (
              <ul className="window-chips">
                {windows.map((w, i) => {
                  const end = w.end > w.start ? w.end : w.end + 1440;
                  const state =
                    status && status.start === w.start
                      ? status.active
                        ? "is-now"
                        : "is-next"
                      : end <= minute
                        ? "is-past"
                        : "";
                  return (
                    <li
                      key={w.start}
                      dir="ltr"
                      className={`window-chip ${state}${lit === i ? " is-lit" : ""}`}
                      onPointerEnter={() => setLit(i)}
                      onPointerLeave={() => setLit(null)}
                    >
                      <span className="tabular-nums whitespace-nowrap">
                        {clock(w.start)}–{clock(w.end % 1440)}
                      </span>
                      {state === "is-now" && (
                        <span className="window-chip-tag">{lead.chipNow}</span>
                      )}
                      {state === "is-next" && (
                        <span className="window-chip-tag">{lead.chipNext}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm pt-1">
        <Link
          prefetch={false}
          href={feederHref(locale, feeder.feeder_id)}
          className="link"
        >
          {lead.open}
        </Link>
        {pinned ? (
          <>
            <button
              type="button"
              className="link"
              aria-expanded={sharing}
              onClick={() => setSharing((v) => !v)}
            >
              {lead.share}
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setFinding(true)}
            >
              {lead.change}
            </button>
            <button type="button" className="link" onClick={() => setPin(null)}>
              {lead.unpin}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="link"
            onClick={() => setPin(feeder.feeder_id)}
          >
            {lead.pinThis}
          </button>
        )}
      </p>
      {pinned && sharing && (
        <SharePanel
          feeder={feeder}
          locale={locale}
          t={lead}
          onClose={() => setSharing(false)}
        />
      )}
    </section>
  );
}

/** Search the feeders passed in (those with a published schedule) and pin one. */
export function FeederFinder({
  locale,
  t,
  feeders,
  onDone,
  heading = "h1",
  initial = "",
}: {
  locale: string;
  t: LeadStrings;
  feeders: Feeder[];
  onDone?: () => void;
  heading?: "h1" | "h2";
  /** Start with this search filled in (Ask Roshni: the place a question named); the list opens
   *  when the box is used. */
  initial?: string;
}) {
  const [H, hid, big] = headingOf(heading);
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Feeder | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const { lead } = t;
  const all = feeders;
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) =>
      !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const term = searchText(q);
  // A neighbourhood no feeder is named after shows its wider area, and the status line says so.
  const { hits, near } = useMemo(() => {
    if (term.length < 2) return { hits: [], near: null };
    const text = (f: Feeder) =>
      [
        f.name,
        f.feeder_code ?? "",
        f.grid ?? "",
        f.ibc ?? "",
        f.circle ?? "",
        circleName(f.circle) ?? "",
        searchAliases(f.feeder_id, f.search_aliases),
      ].join(" ");
    const area = nearArea(q);
    // For such a name only feeders carrying the whole name count, not its separate words.
    const named = area
      ? all.filter((f) => ` ${searchText(text(f))} `.includes(` ${term} `))
      : searchItems(all, text, q);
    return named.length || !area
      ? { hits: named, near: null }
      : { hits: searchItems(all, text, area.term, false), near: area };
  }, [all, q, term]);
  // A new search starts at the top of its list.
  useEffect(() => list.current?.scrollTo(0, 0), [term]);
  // Choosing a feeder "connects" it for a moment (a spark runs into the bulb) before the lead
  // story replaces the finder; instant with reduced motion.
  const choose = (f: Feeder) => {
    setOpen(false);
    const pin = () => {
      setPin(f.feeder_id);
      onDone?.();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return pin();
    setPicked(f);
    window.setTimeout(pin, 950);
  };
  const status =
    term.length < 2
      ? ""
      : near && hits.length
        ? fill(lead.nearResults, { n: hits.length, area: near.label }, locale)
        : hits.length
          ? fill(lead.results, { n: hits.length }, locale)
          : lead.noResults;
  return (
    <section aria-labelledby={hid} className="space-y-3">
      <p className="kicker">{lead.kicker}</p>
      <H id={hid} className={`headline ${big}`}>
        {lead.findTitle}
      </H>
      <p className="max-w-prose">{lead.findIntro}</p>
      {/* Results float over the page (no reflow below); Escape or a click outside closes them. */}
      <div ref={box} className="relative max-w-xl">
        <label className="block">
          <span className="sr-only">{t.common.search}</span>
          <input
            type="search"
            className="field w-full text-lg"
            placeholder={t.common.searchPlaceholder}
            value={q}
            disabled={picked !== null}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          />
        </label>
        <p aria-live="polite" className="sr-only">
          {status}
        </p>
        {picked && (
          <div
            role="status"
            className="connect-panel mt-2 flex items-center gap-3 border-[1.5px] border-ink bg-surface px-3 py-2"
          >
            <svg
              viewBox="0 0 124 50"
              className="h-11 w-28 shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <path
                d="M2 34Q42 46 82 33"
                fill="none"
                className="stroke-line"
                strokeWidth={1.5}
              />
              <path
                d="M2 34Q42 46 82 33"
                pathLength={200}
                fill="none"
                className="connect-wire stroke-wire"
                strokeWidth={4}
                strokeLinecap="round"
              />
              <g transform="translate(80 1)" className="connect-bulb text-ink">
                <BulbArt />
              </g>
            </svg>
            <p className="min-w-0">
              <span className="kicker block">{lead.connecting}</span>
              <bdi className="headline text-xl">{picked.name}</bdi>
            </p>
          </div>
        )}
        {open && !picked && term.length >= 2 && (
          <div
            id={listId}
            className="pop-in absolute inset-x-0 top-full z-20 mt-1 border-[1.5px] border-ink bg-surface shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45)]"
          >
            <p className="kicker px-3 pt-2 pb-1 text-muted" aria-hidden="true">
              {status}
            </p>
            {hits.length > 0 && (
              <ul ref={list} className="max-h-[22rem] overflow-y-auto">
                {hits.map((f, i) => (
                  <li
                    key={f.feeder_id}
                    // Every match is listed; rows out of view are not laid out until scrolled to.
                    className={`${i < 8 ? "stagger-in " : ""}border-t border-line [content-visibility:auto] [contain-intrinsic-size:auto_3.75rem]`}
                    style={{ "--i": i } as React.CSSProperties}
                  >
                    <button
                      type="button"
                      className="w-full text-start px-3 py-2 flex items-baseline gap-3 hover:bg-bg focus-visible:bg-bg"
                      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
                      onClick={() => choose(f)}
                    >
                      <span className="flex-1 min-w-0">
                        <bdi className="font-semibold">{f.name}</bdi>
                        <span className="block text-sm text-muted">
                          {t.sources[f.source]}
                          {areaOf(f) && (
                            <>
                              {" · "}
                              <bdi>{areaOf(f)}</bdi>
                            </>
                          )}
                          {f.feeder_code && (
                            <>
                              {" · "}
                              <span className="font-mono">{f.feeder_code}</span>
                            </>
                          )}
                        </span>
                      </span>
                      <span className="chip shrink-0">{lead.pin}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {onDone && (
        <button type="button" className="link text-sm" onClick={onDone}>
          {lead.cancel}
        </button>
      )}
    </section>
  );
}
