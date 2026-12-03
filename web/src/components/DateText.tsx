import { dateLabel } from "@/lib/time";

/** An ISO date shown for the locale: English keeps "2026-12-03", Urdu reads "3 دسمبر 2026". */
export function DateText({ iso, locale, className }: { iso: string; locale: string; className?: string }) {
  return (
    <time dateTime={iso} dir={locale === "en" ? "ltr" : undefined} className={className}>
      {dateLabel(iso, locale)}
    </time>
  );
}
