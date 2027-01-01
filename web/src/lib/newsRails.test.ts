import { expect, test } from "vitest";
import type { NewsHeadline } from "@/types/v1";
import { newsRails, quietSince } from "./newsRails";

const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ link: `l${i}`, published_at: "2026-12-01T00:00:00Z" }) as NewsHeadline);

test("newer half first, at most six a column", () => {
  const sizes = (n: number) => [newsRails(items(n)).latest.length, newsRails(items(n)).earlier.length];
  expect(sizes(0)).toEqual([0, 0]);
  expect(sizes(3)).toEqual([2, 1]);
  expect(sizes(12)).toEqual([6, 6]);
  expect(sizes(20)).toEqual([6, 6]);
  expect(newsRails(items(20)).earlier[0].link).toBe("l6");
});

test("old headlines are announced as old", () => {
  expect(quietSince(items(2), "2026-12-10T00:00:00Z")).toBeNull();
  expect(quietSince(items(2), "2027-01-10T00:00:00Z")).toBe("2026-12-01");
  expect(quietSince([], "2027-01-10T00:00:00Z")).toBeNull();
});
