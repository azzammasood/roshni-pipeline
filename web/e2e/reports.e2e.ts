// Crowd outage reports in a real browser, Worker mocked (NEXT_PUBLIC_ASK_URL=http://ask.invalid):
// the three buttons send {feeder, kind}, the banner appears only while no plan shows the feeder
// dark, /reports/ shows a flagged event by area and minute, and axe finds nothing on the new parts.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const FEEDER = "/roshni-site/en/feeder/ke-3armu/";
// ke:3ARMU (fixture) is scheduled dark 10:05-11:35 and 14:05-15:35 Karachi time, among others.
const NOON = new Date("2026-12-21T07:00:00Z"); // 12:00 in Karachi: no window
const DARK = new Date("2026-12-21T09:30:00Z"); // 14:30 in Karachi: inside a window

const LIVE = { status: "ok", feeder: "ke:3ARMU", window_min: 30, threshold: 3, off: 4, back: 1, low: 0, last_off: "2026-12-21T06:58:00Z", last_back: "2026-12-21T06:59:00Z" };
const EVENT = {
  id: "2026-12-21T06:40",
  start: "2026-12-21T06:40:00Z",
  last_off: "2026-12-21T06:47:00Z",
  ongoing: false,
  feeders: 12,
  reports: 14,
  cities: [{ city: "karachi", feeders: 7 }, { city: "islamabad", feeders: 5 }],
  timeline: [
    { minute: "2026-12-21T06:40:00Z", off: 5, back: 0, low: 0 },
    { minute: "2026-12-21T06:44:00Z", off: 9, back: 0, low: 1 },
    { minute: "2026-12-21T07:30:00Z", off: 0, back: 6, low: 0 },
  ],
  areas: [
    { city: "karachi", area: "IBC - Landhi", feeders: 7, off: 8, back: 4, low: 1, first_off: "2026-12-21T06:40:00Z", first_back: "2026-12-21T07:30:00Z" },
    { city: "islamabad", area: "G-6", feeders: 5, off: 6, back: 2, low: 0, first_off: "2026-12-21T06:44:00Z", first_back: null },
  ],
  news: [{ outlet: "Dawn", title: "Power breakdown hits several cities", link: "https://www.dawn.com/news/1", published_at: "2026-12-21T08:00:00Z" }],
};
const STATS = { status: "ok", days: [{ date: "2026-12-21", off: 14, back: 6, low: 1, feeders: 12, rejected: { too_soon: 3, failed_check: 1 } }] };

async function mock(page: Page, at: Date) {
  const posts: unknown[] = [];
  await page.clock.setFixedTime(at);
  await page.route("http://ask.invalid/**", async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/v1/report") {
      posts.push(route.request().postDataJSON());
      return route.fulfill({ json: { ...LIVE, off: 5 } });
    }
    if (p === "/v1/reports/live") return route.fulfill({ json: LIVE });
    if (p === "/v1/reports/events") return route.fulfill({ json: { status: "ok", rules: {}, events: [EVENT] } });
    if (p === "/v1/reports/stats") return route.fulfill({ json: STATS });
    return route.fulfill({ status: 503, json: { status: "error" } });
  });
  return posts;
}

test("a button sends the feeder and kind, and the count comes back", async ({ page }) => {
  const posts = await mock(page, NOON);
  await page.goto(FEEDER);
  await page.getByRole("button", { name: "Power off" }).click();
  await expect(page.getByRole("status")).toContainText("Your report is counted");
  expect(posts).toEqual([{ feeder: "ke:3ARMU", kind: "off" }]);
});

test("unscheduled outage is shown only while the schedule shows power", async ({ page }) => {
  await mock(page, NOON);
  await page.goto(FEEDER);
  await expect(page.getByText("Unscheduled outage reported: 4 Power off reports in 30 minutes")).toBeVisible();
  await mock(page, DARK);
  await page.reload();
  await expect(page.getByText("Power off 4 · Power back 1")).toBeVisible();
  await expect(page.getByText("Unscheduled outage reported")).toHaveCount(0);
  await expect(page.getByText("so these reports are not called unscheduled")).toBeVisible();
});

test("/reports/ shows a flagged event by area, earliest first, with the headline signal", async ({ page }) => {
  await mock(page, NOON);
  await page.goto("/roshni-site/en/reports/");
  await expect(page.getByText("12 feeders in 2 cities reported Power off (14 reports).")).toBeVisible();
  const rows = page.locator("table.data").first().locator("tbody tr");
  await expect(rows.first()).toContainText("Landhi");
  await expect(rows.nth(1)).toContainText("G-6");
  await expect(page.getByRole("link", { name: "Power breakdown hits several cities" })).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  for (const [name, path] of [
    ["feeder with reports", FEEDER],
    ["Urdu feeder with reports", "/roshni-site/ur/feeder/ke-3armu/"],
    ["my feeder", "/roshni-site/en/my-feeder/?pin=ke-3armu"],
    ["reports", "/roshni-site/en/reports/"],
    ["Urdu reports", "/roshni-site/ur/reports/"],
    ["health with reports", "/roshni-site/en/health/"],
    ["Urdu health with reports", "/roshni-site/ur/health/"],
  ] as const) {
    test(`axe: ${name}, ${theme}, 375 px`, async ({ page }) => {
      await mock(page, NOON);
      await page.addInitScript((t) => {
        localStorage.setItem("roshni:theme", t);
        sessionStorage.setItem("roshni:intro", "1");
      }, theme);
      await page.setViewportSize({ width: 375, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      if (path.includes("feeder")) await expect(page.locator("#report-title")).toBeVisible();
      if (path.includes("reports")) await page.locator("details summary").first().click();
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
      const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      expect(sw, path).toBeLessThanOrEqual(iw);
    });
  }
}
