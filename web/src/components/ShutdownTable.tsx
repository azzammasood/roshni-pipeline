"use client";
import { searchItems } from "@/lib/search";
import { searchAliases } from "@/lib/searchAliases";
import { DateText } from "@/components/DateText";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { karachiDate } from "@/lib/time";
import { feederHref } from "@/lib/urls";
import { useExport } from "@/lib/useExport";
import type { PlannedShutdown } from "@/types/v1";
import { ScrollRegion } from "@/components/ScrollRegion";
import { ClockRange } from "@/components/Clock";
import { MatchInfo } from "@/components/MatchInfo";
import { ReleaseLink } from "@/components/ReleaseLink";

type Strings = Pick<
  Dictionary,
  "shutdowns" | "common" | "matchState" | "feeder" | "match"
>;
type SortKey = "date" | "circle" | "name" | "match";
const PAGE = 50;
const STATES: PlannedShutdown["feeder_match_state"][] = [
  "matched",
  "pending_review",
  "unmatched",
  "out_of_scope",
];

export function ShutdownTable({ locale, t }: { locale: string; t: Strings }) {
  const state = useExport(["feeders", "planned_shutdowns"] as const);
  const [query, setQuery] = useState("");
  const [circle, setCircle] = useState("");
  const [match, setMatch] = useState("");
  const [upcoming, setUpcoming] = useState(false);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: "date",
    desc: true,
  });

  const all = useMemo(
    () => (state.status === "ready" ? state.data.planned_shutdowns.data : []),
    [state],
  );
  const names = useMemo(
    () =>
      state.status === "ready"
        ? new Map(state.data.feeders.data.map((f) => [f.feeder_id, f.name]))
        : new Map<string, string>(),
    [state],
  );
  const circles = useMemo(
    () => [...new Set(all.map((s) => s.circle_as_printed))].sort(),
    [all],
  );

  // Only read the clock when the filter is on (after user input, so never during prerender).
  const today = upcoming ? karachiDate(new Date()) : "";
  const kept = all.filter(
    (s) =>
      (!circle || s.circle_as_printed === circle) &&
      (!match || s.feeder_match_state === match) &&
      (!upcoming || s.outage_date >= today),
  );
  const rows = searchItems(
    kept,
    (s) =>
      `${s.feeder_name_as_printed} ${names.get(s.feeder_id ?? "") ?? ""} ${s.release_no ?? ""} ${searchAliases(s.feeder_id ?? "")}`,
    query,
  );
  const value = (r: PlannedShutdown): string =>
    sort.key === "date"
      ? r.start_utc
      : sort.key === "circle"
        ? r.circle_as_printed
        : sort.key === "name"
          ? r.feeder_name_as_printed.toLowerCase()
          : `${STATES.indexOf(r.feeder_match_state)}${(names.get(r.feeder_id ?? "") ?? "").toLowerCase()}`;
  rows.sort((a, b) => {
    const c =
      value(a).localeCompare(value(b)) ||
      a.start_utc.localeCompare(b.start_utc);
    return sort.desc ? -c : c;
  });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE, current * PAGE + PAGE);
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(0);
    };

  if (state.status === "error") return <p role="alert">{t.common.loadError}</p>;
  if (state.status === "loading")
    return <p className="text-muted">{t.common.loading}</p>;

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 sm:grid-cols-4 items-end"
        onSubmit={(e) => e.preventDefault()}
      >
        <label className="grid gap-1 text-sm sm:col-span-2">
          <span className="kicker">{t.common.search}</span>
          <input
            type="search"
            className="field"
            placeholder={t.shutdowns.searchPlaceholder}
            value={query}
            onChange={(e) => reset(setQuery)(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="kicker">{t.shutdowns.circle}</span>
          <select
            className="field"
            value={circle}
            onChange={(e) => reset(setCircle)(e.target.value)}
          >
            <option value="">{t.shutdowns.allCircles}</option>
            {circles.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="kicker">{t.shutdowns.state}</span>
          <select
            className="field"
            value={match}
            onChange={(e) => reset(setMatch)(e.target.value)}
          >
            <option value="">{t.shutdowns.allStates}</option>
            {STATES.map((s) => (
              <option key={s} value={s}>
                {t.matchState[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex gap-2 items-center text-sm sm:col-span-4">
          <input
            type="checkbox"
            checked={upcoming}
            onChange={(e) => reset(setUpcoming)(e.target.checked)}
          />
          {t.shutdowns.upcoming}
        </label>
      </form>

      <p aria-live="polite">
        {fill(t.shutdowns.results, { n: rows.length }, locale)}
      </p>

      {rows.length > 0 && (
        <ScrollRegion label={t.shutdowns.title} tall>
          <table className="data">
            <thead>
              <tr>
                <SortHeader
                  k="date"
                  label={t.common.date}
                  sort={sort}
                  setSort={reset(setSort)}
                  t={t}
                  locale={locale}
                />
                <th scope="col" className="hidden sm:table-cell">
                  {t.common.window}
                </th>
                <SortHeader
                  k="circle"
                  label={t.shutdowns.circle}
                  sort={sort}
                  setSort={reset(setSort)}
                  t={t}
                  locale={locale}
                  className="hidden sm:table-cell"
                />
                <SortHeader
                  k="name"
                  label={t.feeder.asPrinted}
                  sort={sort}
                  setSort={reset(setSort)}
                  t={t}
                  locale={locale}
                />
                <SortHeader
                  k="match"
                  label={t.shutdowns.state}
                  sort={sort}
                  setSort={reset(setSort)}
                  t={t}
                  locale={locale}
                />
                <th scope="col" className="hidden sm:table-cell">
                  {t.feeder.release}
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.shutdown_id}>
                  <td className="tabular-nums whitespace-nowrap">
                    <DateText iso={s.outage_date} locale={locale} />
                    {/* Narrow screens: window under the date, so the match column stays in view. */}
                    <span className="block text-xs text-muted sm:hidden">
                      <ClockRange start={s.start_local} end={s.end_local} />
                    </span>
                  </td>
                  <td className="hidden sm:table-cell">
                    <ClockRange start={s.start_local} end={s.end_local} />
                  </td>
                  <td className="hidden sm:table-cell">
                    <bdi>{s.circle_as_printed}</bdi>
                  </td>
                  <td>
                    <bdi>{s.feeder_name_as_printed}</bdi>
                    <span className="block text-xs text-muted sm:hidden">
                      <bdi>{s.circle_as_printed}</bdi> ·{" "}
                      <ReleaseLink
                        no={s.release_no}
                        period={s.release_period}
                        locale={locale}
                        t={t.common}
                      />
                    </span>
                  </td>
                  <td>
                    {s.feeder_id && s.feeder_match_state === "matched" ? (
                      <>
                        <Link
                          prefetch={false}
                          href={feederHref(locale, s.feeder_id)}
                          className="link"
                        >
                          <bdi>{names.get(s.feeder_id) ?? s.feeder_id}</bdi>
                        </Link>
                        <span className="block">
                          <MatchInfo
                            confidence={s.match_confidence}
                            review={s.match_review}
                            printed={s.feeder_name_as_printed}
                            matched={names.get(s.feeder_id) ?? s.feeder_id}
                            locale={locale}
                            t={{
                              ...t.match,
                              confidence: t.common.confidence,
                              exact: t.common.exact,
                            }}
                          />
                        </span>
                      </>
                    ) : (
                      <span className="text-muted">
                        {t.matchState[s.feeder_match_state]}
                      </span>
                    )}
                  </td>
                  <td className="hidden sm:table-cell">
                    <ReleaseLink
                      no={s.release_no}
                      period={s.release_period}
                      locale={locale}
                      t={t.common}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}

      {pages > 1 && (
        <nav
          aria-label={fill(t.common.page, { page: current + 1, pages }, locale)}
          className="flex gap-4 items-center"
        >
          <button
            type="button"
            className="link disabled:opacity-40"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            {t.common.previous}
          </button>
          <span className="text-sm text-muted">
            {fill(t.common.page, { page: current + 1, pages }, locale)}
          </span>
          <button
            type="button"
            className="link disabled:opacity-40"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            {t.common.next}
          </button>
        </nav>
      )}
    </div>
  );
}

function SortHeader({
  k,
  label,
  sort,
  setSort,
  t,
  locale,
  className,
}: {
  k: SortKey;
  label: string;
  sort: { key: SortKey; desc: boolean };
  setSort: (v: { key: SortKey; desc: boolean }) => void;
  t: Strings;
  locale: string;
  className?: string;
}) {
  const active = sort.key === k;
  return (
    <th
      scope="col"
      className={className}
      aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}
    >
      <button
        type="button"
        className="inline-flex items-center gap-1 font-semibold text-start hover:underline"
        title={fill(t.shutdowns.sortBy, { col: label }, locale)}
        onClick={() =>
          setSort({ key: k, desc: active ? !sort.desc : k === "date" })
        }
      >
        {label}
        <span aria-hidden="true" className={active ? "" : "opacity-30"}>
          {active && !sort.desc ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}
