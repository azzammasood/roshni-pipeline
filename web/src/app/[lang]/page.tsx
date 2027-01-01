import { NationalPanel } from "@/components/NationalPanel";
import { NewsRail } from "@/components/NewsRail";
import { HomeLead } from "@/components/HomeLead";
import { fill } from "@/i18n/fill";
import { newsRails, quietSince } from "@/lib/newsRails";
import { loadDocument } from "@/lib/data";
import { schedulePlans } from "@/lib/plans";
import { resolveLocale } from "@/lib/locale";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { locale, dict } = await resolveLocale(params);
  const national = await loadDocument("national");
  const news = await loadDocument("news");
  const profiles = (await loadDocument("dark_profiles")).data;
  const plans = schedulePlans(profiles, national.data, locale);
  const { latest, earlier } = newsRails(news.data);
  const quiet = quietSince(news.data, news.generated_at);
  const note = [
    latest.length === 0 && dict.news.empty,
    latest.length > 0 && locale !== "en" && dict.news.inEnglish,
    quiet && fill(dict.news.quiet, { date: quiet }, locale),
  ]
    .filter(Boolean)
    .join(" ");
  // A newspaper front page (owner, 2027-01-01; motion.css "Front page"): the main story in the
  // middle, headlines in both margins. The main story comes first in the source, so it also leads
  // on phones and for screen readers.
  return (
    <div className="front-page">
      <div className="front-main">
        <HomeLead series={national.data.series} locale={locale} t={dict.homeLead} />
        {/* National only (owner, 2026-12-27): one city's schedule lives on /now/ and its city page. */}
        <NationalPanel data={national.data} locale={locale} t={dict.national} plans={plans} />
      </div>
      <NewsRail
        id="news"
        className="is-latest"
        title={dict.news.latest}
        note={note || undefined}
        items={latest}
        locale={locale}
        t={dict.news}
      />
      {earlier.length > 0 && (
        <NewsRail
          id="news-earlier"
          className="is-earlier"
          title={dict.news.earlier}
          items={earlier}
          locale={locale}
          t={dict.news}
        />
      )}
    </div>
  );
}
