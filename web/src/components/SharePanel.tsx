"use client";
// Share a pinned feeder with another device or person: a QR code (drawn here, so the link never
// goes to a QR service), WhatsApp, the phone's own share menu, or a copied link. The link opens
// My feeder with that feeder shown and a one-tap Pin; nothing is stored on a server.
import { useMemo, useState } from "react";
import { encode } from "uqr";
import { fill } from "@/i18n/fill";
import type { Dictionary } from "@/i18n/dictionaries";
import { shareUrl, whatsappUrl } from "@/lib/share";
import type { Feeder } from "@/types/v1";

function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = useMemo(() => encode(text, { ecc: "M", border: 2 }), [text]);
  // One path of unit squares: crisp at any size, black on white in both themes (cameras need it).
  const d = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x},${y}h1v1h-1z` : ""))).join("");
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="share-qr block w-48 h-48 sm:w-56 sm:h-56"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

export function SharePanel({
  feeder,
  locale,
  t,
  onClose,
}: {
  feeder: Feeder;
  locale: string;
  t: Dictionary["lead"];
  onClose: () => void;
}) {
  const url = shareUrl(window.location.origin, locale, feeder.feeder_id);
  const text = `${fill(t.shareText, { name: feeder.name }, locale)} ${url}`;
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard blocked: the link is shown below to copy by hand.
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: feeder.name, text: fill(t.shareText, { name: feeder.name }, locale), url });
    } catch {
      // Dismissed or unsupported: the other ways stay on screen.
    }
  };

  return (
    <div role="group" aria-label={t.shareTitle} className="share-panel rule pt-3 space-y-3">
      <p className="font-semibold">{t.shareTitle}</p>
      <p className="text-sm text-muted max-w-prose">{t.shareIntro}</p>
      <div className="flex flex-wrap items-start gap-5">
        <div className="p-2 bg-white border border-[#14213d]">
          <QrCode text={url} label={fill(t.shareQr, { name: feeder.name }, locale)} />
        </div>
        <div className="flex flex-col gap-2 text-sm min-w-0">
          <a className="chip px-3 py-1 text-center" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">
            {t.shareWhatsApp}
          </a>
          {canShare && (
            <button type="button" className="chip px-3 py-1" onClick={share}>
              {t.shareMore}
            </button>
          )}
          <button type="button" className="chip px-3 py-1" onClick={copy}>
            {copied ? t.shareCopied : t.shareCopy}
          </button>
          <span role="status" className="sr-only">
            {copied ? t.shareCopied : ""}
          </span>
          <code dir="ltr" className="text-xs break-all max-w-[18rem] select-all">
            {url}
          </code>
          <button type="button" className="link self-start" onClick={onClose}>
            {t.shareClose}
          </button>
        </div>
      </div>
    </div>
  );
}
