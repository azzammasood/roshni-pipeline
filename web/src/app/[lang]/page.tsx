import { DarkNowPanel } from "@/components/DarkNowPanel";
import { NationalPanel } from "@/components/NationalPanel";
import { NewsStrip } from "@/components/NewsStrip";
import { HomeLead } from "@/components/HomeLead";
import { PageNav } from "@/components/PageNav";
import { Reveal } from "@/components/Reveal";
import { fill } from "@/i18n/dictionaries";
import { loadDocument } from "@/lib/data";
import { karachiDay, maintenanceDays } from "@/lib/homeLead";
import { schedulePlans } from "@/lib/plans";
import { resolveLocale } from "@/lib/locale";
import { karachiDate } from "@/lib/time";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { locale, dict } = await resolveLocale(params);
  const feeders = (await loadDocument("feeders")).data.filter((f) => f.has_schedule);
  const iesco = feeders.filter((f) => f.source === "iesco").length;
  const national = await loadDocument("national");
  const news = await loadDocument("news");
  const profiles = (await loadDocument("dark_profiles")).data;
  const plans = schedulePlans(profiles, national.data, locale);
  const upcoming = await loadDocument("maintenance_upcoming");
  const builtOn = karachiDate(new Date(upcoming.generated_at));
  const days = maintenanceDays(upcoming.data, (await loadDocument("planned_shutdowns")).data, builtOn);
  const { home, common, matchState, sources, lead } = dict;
  const jump: [string, string][] = [
    ["#national", home.jumpNational],
    ["#news", home.jumpNews],
    ["#listings", home.jumpNow],
  ];
  return (
    <div className="space-y-12">
      <PageNav label={home.jumpLabel} links={jump} />
      <HomeLead
        ke={karachiDay(profiles, builtOn)}
        days={days}
        builtOn={builtOn}
        locale={locale}
        t={{ digest: dict.digest, lead: dict.lead }}
      />
      {/* The national picture first (owner, 2026-10-13), then the visitor's own feeder. */}
      <NationalPanel data={national.data} locale={locale} t={dict.national} plans={plans} />
      <Reveal>
        <NewsStrip items={news.data} limit={6} builtAt={news.generated_at} locale={locale} t={dict.news} />
      </Reveal>
      <div className="rule pt-6 scroll-mt-4">
        <DarkNowPanel
          locale={locale}
          counts={fill(home.counts, { feeders: feeders.length, iesco, ke: feeders.length - iesco }, locale)}
          t={{ home, common, matchState, sources, lead, maintenance: dict.maintenance, halves: { am: dict.site.clock.am, pm: dict.site.clock.pm } }}
        />
      </div>
    </div>
  );
}
