// One headline column of the home page's newspaper layout (owner, 2027-01-01): recent load-shedding
// headlines from the approved outlets' feeds. Headline, outlet, date and a link to the original
// only; the words are the outlet's, never Roshni's, and headlines stay in the language the outlet
// published them in.
import { DateText } from "@/components/DateText";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { karachiDate } from "@/lib/time";
import type { NewsHeadline } from "@/types/v1";
import Link from "next/link";
import { cityHref } from "@/lib/cities";
import { num } from "@/lib/format";

export function NewsRail({
  id,
  title,
  note,
  items,
  locale,
  t,
  className,
}: {
  id: string;
  title: string;
  /** A short line under the title (language, or how old the newest headline is). */
  note?: string;
  items: NewsHeadline[];
  locale: string;
  t: Dictionary["news"];
  className: string;
}) {
  return (
    <section aria-labelledby={id} className={`news-rail ${className}`}>
      <h2 id={id} className="headline news-rail-title">
        {title}
      </h2>
      {note && <p className="pt-2 text-sm text-muted">{note}</p>}
      <ol>
        {items.map((h) => {
          const when = h.published_at ?? h.first_seen_at;
          const places = h.places ?? [];
          return (
            <li key={h.link} className="news-item">
              <p className="kicker text-muted flex flex-wrap gap-x-2">
                <span>{h.outlet}</span>
                {when && <DateText iso={karachiDate(new Date(when))} locale={locale} className="font-mono" />}
              </p>
              <a
                href={h.link}
                rel="noopener noreferrer"
                target="_blank"
                className="headline block hover:underline decoration-wire decoration-2 underline-offset-4"
              >
                <span lang="en" dir="ltr" className="block text-start">
                  {h.title}
                </span>
              </a>
              {places.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-1" aria-label={t.placesLabel}>
                  {places.map((p) => {
                    const href = p.kind === "company" ? cityHref(locale, p.key) : null;
                    const text = (
                      <>
                        {p.label}
                        {p.method === "fuzzy" && (
                          <span className="text-muted"> · {fill(t.fuzzy, { c: num(p.confidence, locale) }, locale)}</span>
                        )}
                      </>
                    );
                    return (
                      <li key={p.kind + p.key} className="chip" dir="ltr">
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
    </section>
  );
}
