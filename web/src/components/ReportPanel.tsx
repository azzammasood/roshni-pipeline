"use client";
// Three buttons on a feeder page and on My feeder (owner, 2026-12-21): Power off, Power back,
// Low or unstable voltage, for this feeder only. Reports go to the Worker (Turnstile, one per
// person per feeder every 15 minutes); the live counts come back from it. When enough Power off
// reports arrive while no published plan shows the feeder dark, the panel says "unscheduled
// outage reported" with the count. Reports are what people said, never a confirmation.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { SITE_KEY, turnstileToken, warmTurnstile } from "@/lib/ask/turnstile";
import { type FeederPlans, KINDS, type Kind, type Live, REPORTS_ON, fetchLive, scheduledDark, sendReport } from "@/lib/crowd";
import { num } from "@/lib/format";

const POLL_MS = 120_000;

export function ReportPanel({
  feederId,
  plans,
  locale,
  t,
}: {
  feederId: string;
  plans: FeederPlans;
  locale: string;
  t: Dictionary["crowd"];
}) {
  const [live, setLive] = useState<Live | null | undefined>(undefined);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const human = useRef<HTMLDivElement>(null);
  const n = (v: number) => num(v, locale);

  const refresh = useCallback(() => {
    setNow(new Date());
    void fetchLive(feederId).then(setLive);
  }, [feederId]);

  useEffect(() => {
    if (!REPORTS_ON) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first read after hydration
    setLive(undefined);
    setMessage(null);
    refresh();
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  if (!REPORTS_ON) return null;

  async function send(kind: Kind) {
    setBusy(kind);
    setMessage(t.sending);
    let token: string | null = null;
    try {
      token = human.current ? await turnstileToken(human.current, locale) : null;
    } catch {
      setBusy(null);
      setMessage(t.checkFailed);
      return;
    }
    const r = await sendReport(feederId, kind, token);
    setBusy(null);
    setNow(new Date());
    if (r.status === "ok") {
      setLive(r.live);
      setMessage(t.thanks);
    } else if (r.status === "rejected" && r.reason === "too_soon") {
      setMessage(fill(t.tooSoon, { m: n(Math.max(1, Math.ceil((r.retry_after_s ?? 60) / 60))) }, locale));
    } else if (r.status === "rejected" && r.reason === "site_busy") setMessage(t.busy);
    else if (r.status === "rejected" && (r.reason === "no_check" || r.reason === "failed_check")) setMessage(t.checkFailed);
    else setMessage(t.failed);
  }

  const label: Record<Kind, string> = { off: t.off, back: t.back, low: t.low };
  const dark = now ? scheduledDark(plans, now) : false;
  const flagged = live && now && live.off >= live.threshold && !dark;
  const m = live ? n(live.window_min) : "";

  return (
    <section aria-labelledby="report-title" className="rule pt-4 space-y-3">
      <p className="kicker">{t.kicker}</p>
      <h2 id="report-title" className="headline text-2xl sm:text-3xl">
        {t.title}
      </h2>
      <p className="text-sm max-w-prose">{t.note}</p>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t.title}
        onPointerEnter={warmTurnstile}
        onFocus={warmTurnstile}
      >
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            disabled={busy !== null}
            onClick={() => void send(k)}
            className="border border-ink px-3 py-2 text-sm hover:bg-surface disabled:opacity-60"
          >
            {label[k]}
          </button>
        ))}
      </div>
      {SITE_KEY && (
        <>
          <div ref={human} />
          <p className="text-xs text-muted">{t.humanNote}</p>
        </>
      )}
      <p role="status" aria-live="polite" className="text-sm min-h-[1.25rem]">
        {message}
      </p>
      {flagged && (
        <div className="bg-notice text-notice-ink p-3 space-y-1">
          <p className="font-semibold">{fill(t.unscheduled, { n: n(live.off), m }, locale)}</p>
          <p className="text-sm">{t.unscheduledNote}</p>
        </div>
      )}
      <div className="text-sm space-y-1">
        {live === undefined ? (
          <p className="text-muted">{t.liveLoading}</p>
        ) : live === null ? null : live.off + live.back + live.low === 0 ? (
          <p>{fill(t.liveNone, { m }, locale)}</p>
        ) : (
          <>
            <p className="font-semibold">{fill(t.liveTitle, { m }, locale)}</p>
            <p className="tabular-nums">{fill(t.liveCounts, { off: n(live.off), back: n(live.back), low: n(live.low) }, locale)}</p>
            {live.off >= live.threshold && dark && <p className="text-muted">{t.scheduledNote}</p>}
          </>
        )}
      </div>
      <p className="text-sm">
        <Link prefetch={false} href={`/${locale}/reports/`} className="link">
          {t.more}
        </Link>
      </p>
    </section>
  );
}
