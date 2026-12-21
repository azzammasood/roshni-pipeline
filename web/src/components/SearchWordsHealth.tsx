// /health/ "Search words from visitors" (export 1.16.0 health.search_words): what the Worker
// received in the window, what it refused and why, and what the publish rules kept or dropped.
import { Stamp } from "@/components/Clock";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import type { SearchWords, WordReason } from "@/types/v1";

type Strings = Dictionary["searchWords"];

function Reasons({ title, rows, t, n }: { title: string; rows: WordReason[]; t: Strings; n: (v: number) => string }) {
  const names = t.reasons as Record<string, string>;
  return (
    <div className="space-y-2">
      <h3 className="headline text-2xl">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm">{t.none}</p>
      ) : (
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t.reason}</th>
              <th scope="col">{t.words}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.reason}>
                <td>{names[r.reason] ?? r.reason}</td>
                <td className="tabular-nums">{n(r.words)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function SearchWordsHealth({
  sw,
  t,
  n,
  locale,
}: {
  sw: SearchWords | null;
  t: Strings;
  n: (v: number) => string;
  locale: string;
}) {
  const tiles: [string, string][] = sw
    ? [
        [n(sw.received), t.received],
        [n(sw.accepted), t.accepted],
        [n(sw.aliases), t.aliases],
        [n(sw.feeders), t.feeders],
      ]
    : [];
  return (
    <section className="rule pt-4 space-y-4">
      <h2 id="search-words" className="headline text-3xl">
        {t.healthTitle}
      </h2>
      <p className="text-sm max-w-prose">{t.healthNote}</p>
      {sw ? (
        <>
          <p className="text-sm text-muted">
            {fill(t.healthWindow, { n: n(sw.window_days) }, locale)} {t.checkedAt}{" "}
            <Stamp iso={sw.checked_at} locale={locale} />
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4">
            {tiles.map(([value, label]) => (
              <div key={label} className="border-t border-line pt-2 flex flex-col-reverse">
                <dt className="text-sm">{label}</dt>
                <dd className="headline text-3xl tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-6 sm:grid-cols-2">
            <Reasons title={t.rejectedTitle} rows={sw.rejected} t={t} n={n} />
            <Reasons title={t.droppedTitle} rows={sw.dropped} t={t} n={n} />
          </div>
        </>
      ) : (
        <p className="text-muted">{t.notRun}</p>
      )}
    </section>
  );
}
