// "In the news": recent load-shedding headlines from the approved outlets' feeds. Headline,
// outlet, date and a link to the original only; the words are the outlet's, never Roshni's, and
// headlines stay in the language the outlet published them in.
import { DateText } from "@/components/DateText";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { karachiDate } from "@/lib/time";
import type { NewsHeadline } from "@/types/v1";
import Link from "next/link";
import { cityHref } from "@/lib/cities";
import { num } from "@/lib/format";

/** A newest headline older than this reads "nothing new since", so old items never pass for fresh. */
const QUIET_DAYS = 30;

export function NewsStrip({
  items,
  limit,
  builtAt,
  locale,
  t,
}: {
  items: NewsHeadline[];
  /** Headlines shown before a "show more" fold (home page); all when unset. */
  limit?: number;
  /** When the export was built (UTC ISO), the reference for "how old is the newest headline". */
  builtAt: string;
  locale: string;
  t: Dictionary["news"];
}) {
  const times = items.map((h) => h.published_at ?? h.first_seen_at).filter((w): w is string => !!w).sort();
  const newest = times.at(-1);
  const quiet = newest && (Date.parse(builtAt) - Date.parse(newest)) / 86_400_000 > QUIET_DAYS;
  const headlineList = (list: NewsHeadline[]) => (
    <ol className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3 rule">
      {list.map((h) => {
        const when = h.published_at ?? h.first_seen_at;
        return (
          <li key={h.link} className="border-b border-line py-3 min-w-0">
            <p className="kicker text-muted flex flex-wrap gap-x-2">
              <span>{h.outlet}</span>
              {when && (
                <DateText iso={karachiDate(new Date(when))} locale={locale} className="font-mono" />
              )}
            </p>
            <a
              href={h.link}
              rel="noopener noreferrer"
              target="_blank"
              className="headline text-lg block hover:underline decoration-wire decoration-2 underline-offset-4"
            >
              <span lang="en" dir="ltr" className="block text-start">
                {h.title}
              </span>
              <span className="sr-only"> ({t.external})</span>
            </a>
            {(h.places ?? []).length > 0 && (
              <ul className="mt-1 flex flex-wrap gap-1.5 text-xs" aria-label={t.placesLabel}>
                {(h.places ?? []).map((p) => {
                  const href = p.kind === "company" ? cityHref(locale, p.key) : null;
                  const text = (
                    <>
                      {p.label}
                      {p.method === "fuzzy" && <span className="text-muted"> · {fill(t.fuzzy, { c: num(p.confidence, locale) }, locale)}</span>}
                    </>
                  );
                  return (
                    <li key={p.kind + p.key} className="chip px-1.5 py-0.5" dir="ltr">
                      {href ? (
                        <Link prefetch={false} href={href} className="hover:underline">
                          {text}
                        </Link>
                      ) : (
                        text
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
  return (
    <section aria-labelledby="news" className="space-y-3">
      <p className="kicker">{t.kicker}</p>
      <h2 id="news" className="headline text-2xl sm:text-3xl">
        {t.title}
      </h2>
      {locale !== "en" && <p className="text-sm text-muted">{t.inEnglish}</p>}
      {items.length === 0 ? (
        <p className="text-muted max-w-prose">{t.empty}</p>
      ) : (
        <>
          {headlineList(items.slice(0, limit ?? items.length))}
          {limit !== undefined && items.length > limit && (
            <details>
              <summary className="link cursor-pointer py-2">{fill(t.more, { n: items.length - limit }, locale)}</summary>
              {headlineList(items.slice(limit))}
            </details>
          )}
        </>
      )}
      <p className="text-sm max-w-prose">
        {quiet && <strong className="font-semibold">{fill(t.quiet, { date: karachiDate(new Date(newest)) }, locale)} </strong>}
        {t.cadence}
      </p>
      <p className="text-sm text-muted max-w-prose">
        {t.note} {t.placesNote}
      </p>
    </section>
  );
}
