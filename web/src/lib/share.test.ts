import { encode } from "uqr";
import { describe, expect, it } from "vitest";
import { SHARE_PARAM, shareUrl, whatsappUrl } from "./share";

describe("share links", () => {
  it("opens My feeder with the feeder's slug, in the sender's language", () => {
    expect(shareUrl("https://example.test", "ur", "iesco:attock:012001")).toBe(
      `https://example.test/ur/my-feeder/?${SHARE_PARAM}=iesco-attock-012001`,
    );
  });

  it("sends the whole message to WhatsApp, encoded", () => {
    const url = whatsappUrl("QAZI ABAD: schedule https://example.test/en/my-feeder/?pin=a-b");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.slice("https://wa.me/?text=".length))).toBe(
      "QAZI ABAD: schedule https://example.test/en/my-feeder/?pin=a-b",
    );
  });

  it("fits a long live-site link in a QR code a phone camera reads easily", () => {
    const link = shareUrl("https://azzammasood.github.io", "en", "iesco:attock:012001").replace(
      "https://azzammasood.github.io",
      "https://azzammasood.github.io/roshni-site",
    );
    const { size } = encode(link, { ecc: "M", border: 2 });
    expect(size).toBeLessThanOrEqual(53); // version 6 or lower plus the border
  });
});
