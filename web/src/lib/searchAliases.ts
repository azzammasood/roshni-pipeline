// Extra search words for feeders, entered by the owner (DECISIONS.md 2026-12-20). They only
// help people find a feeder: they are never shown as the feeder's name or as its area.
// Feeder, sub-division and neighbourhood names only; never a consumer's details.
export const SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  // Feeder name and sub-division as IESCO prints them on bills (the feeder list says "SECHS"),
  // and the neighbourhood the owner looked for (DECISIONS.md 2026-12-28).
  "iesco:rawalpindi:090001": ["F.E.C.H.S", "FECHS", "FECS", "Korang Town", "Korang"],
};

/** Search words for one feeder: the owner's above plus the words visitors sent that the daily
 *  publish kept (export 1.16.0 `Feeder.search_aliases`, DECISIONS.md 2026-12-21). Search only. */
export const searchAliases = (feederId: string, sent: readonly string[] = []): string =>
  [...(SEARCH_ALIASES[feederId] ?? []), ...sent].join(" ");
