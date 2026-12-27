import type { Metadata } from "next";
import { DarkNowPanel } from "@/components/DarkNowPanel";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({ params }: PageProps<"/[lang]/now">): Promise<Metadata> {
  return { title: (await resolveLocale(params)).dict.nav.now };
}

/** Who is scheduled to be dark at a chosen time. On its own tab, not the home page (owner,
 *  2026-12-27): only IESCO and K-Electric publish schedules, so it is not a national picture. */
export default async function Now({ params }: PageProps<"/[lang]/now">) {
  const { locale, dict } = await resolveLocale(params);
  const { home, common, matchState, sources, lead, maintenance, site } = dict;
  return (
    <DarkNowPanel
      locale={locale}
      t={{ home, common, matchState, sources, lead, maintenance, halves: { am: site.clock.am, pm: site.clock.pm } }}
    />
  );
}
