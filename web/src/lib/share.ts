// Links for sharing a feeder with another device or person (components/SharePanel).
import { feederSlug } from "./slug";

/** The parameter My feeder reads: ?pin=<feeder slug>. Opening it shows the feeder; only a tap pins. */
export const SHARE_PARAM = "pin";

/** Absolute link to My feeder showing this feeder, in this locale. */
export function shareUrl(origin: string, locale: string, feederId: string) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${origin}${base}/${locale}/my-feeder/?${SHARE_PARAM}=${feederSlug(feederId)}`;
}

/** WhatsApp's own share link (opens the app, or WhatsApp Web, with the text ready to send). */
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
