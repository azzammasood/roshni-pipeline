import { NationalPanel } from "@/components/NationalPanel";
import { NewsStrip } from "@/components/NewsStrip";
import { HomeLead } from "@/components/HomeLead";
import { Reveal } from "@/components/Reveal";
import { loadDocument } from "@/lib/data";
import { schedulePlans } from "@/lib/plans";
import { resolveLocale } from "@/lib/locale";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { locale, dict } = await resolveLocale(params);
  const national = await loadDocument("national");
  const news = await loadDocument("news");
  const profiles = (await loadDocument("dark_profiles")).data;
  const plans = schedulePlans(profiles, national.data, locale);
  return (
    <div className="space-y-12">
      <HomeLead series={national.data.series} locale={locale} t={dict.homeLead} />
      {/* National only (owner, 2026-12-27): one city's schedule lives on /now/ and its city page. */}
      <NationalPanel data={national.data} locale={locale} t={dict.national} plans={plans} />
      <Reveal>
        <NewsStrip items={news.data} limit={6} builtAt={news.generated_at} locale={locale} t={dict.news} />
      </Reveal>
    </div>
  );
}
