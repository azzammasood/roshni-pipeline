import type { Metadata } from "next";
import Link from "next/link";
import { AskPanel } from "@/components/AskPanel";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({ params }: PageProps<"/[lang]/ask">): Promise<Metadata> {
  return { title: (await resolveLocale(params)).dict.nav.ask };
}

// Steps that call a language model (the rest are code): route, admit, screen, SQL, check, run, narrate.
const MODEL_STEPS = new Set([2, 3, 6]);

/** Ask Roshni: questions answered by a query the visitor's browser runs on the published data.
 *  The full pipeline diagram lives on /architecture/ (#ai); each answer shows its own trace. */
export default async function Ask({ params }: PageProps<"/[lang]/ask">) {
  const { locale, dict } = await resolveLocale(params);
  const t = dict.ask;
  return (
    <article className="space-y-8">
      <header className="space-y-3 max-w-4xl">
        <p className="kicker">{t.kicker}</p>
        <h1 className="headline text-4xl sm:text-6xl">{t.title}</h1>
        <p className="text-lg max-w-prose">{t.intro}</p>
      </header>
      <AskPanel locale={locale} t={t} lt={{ lead: dict.lead, common: dict.common, sources: dict.sources }} />
      <section aria-labelledby="ask-how" className="ask-steps-wrap">
        <h2 id="ask-how" className="kicker">
          {t.howTitle}
        </h2>
        <ol className="ask-steps">
          {t.steps.map((s, i) => (
            <li key={s} className={MODEL_STEPS.has(i) ? "is-model" : undefined}>
              {s}
              {MODEL_STEPS.has(i) && <span className="sr-only"> ({t.stepsModel})</span>}
            </li>
          ))}
        </ol>
        <p className="ask-steps-key text-xs text-muted">
          <span aria-hidden="true" />
          {t.stepsModel}
        </p>
        <Link prefetch={false} href={`/${locale}/architecture/#ai`} className="link text-sm">
          {t.stepsLink}
        </Link>
      </section>
    </article>
  );
}
