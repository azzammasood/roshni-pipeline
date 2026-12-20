// Search text for filters: case and periods are ignored, so "S.E.C.H.S" finds "SECHS"
// (and "SECHS" finds "S.E.C.H.S"); runs of spaces count as one.
export const searchText = (s: string): string =>
  s.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();

export const matchesSearch = (haystack: string, query: string): boolean => {
  const q = searchText(query);
  return !q || searchText(haystack).includes(q);
};
