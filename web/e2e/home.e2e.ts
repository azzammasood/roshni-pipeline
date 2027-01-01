// The home page lead: one sentence about Pakistan, its number explained under the company grid, and
// accessibility in both languages and themes.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("one national sentence, with its year and source under the grid", async ({ page }) => {
  await page.goto("/roshni-site/en/");
  await expect(page.locator(".home-lead")).toHaveText(
    "Pakistan loses 3.2 hours of power a day.",
  );
  await expect(page.getByText("companies reported to NEPRA for FY 2024-25")).toBeVisible();
});

test("no single city's schedule on the home page; its own tab lists Islamabad before Karachi", async ({ page }) => {
  await page.goto("/roshni-site/en/");
  await expect(page.locator("#listings")).toHaveCount(0);
  await page.getByRole("link", { name: "Scheduled now" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Who is scheduled to be dark now?");
  const lists = page.locator("details.group-fold > summary");
  await expect(lists).toHaveCount(3);
  await expect(lists.first()).toContainText("IESCO");
  await expect(lists.last()).toContainText("K-Electric");
});

// The newspaper layout (owner, 2027-01-01): headlines in both margins, every fiscal year in view.
for (const [locale, width] of [["en", 1280], ["en", 1440], ["ur", 1280], ["ur", 1440]] as const)
  test(`front page in three columns: ${locale} ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/roshni-site/${locale}/`);
    const box = async (s: string) => (await page.locator(s).boundingBox())!;
    const [main, latest, earlier] = [await box(".front-main"), await box(".is-latest.news-rail"), await box(".is-earlier.news-rail")];
    const [left, right] = locale === "ur" ? [earlier, latest] : [latest, earlier];
    expect(left.x + left.width).toBeLessThanOrEqual(main.x + 1);
    expect(right.x).toBeGreaterThanOrEqual(main.x + main.width - 1);
    const hidden = await page.locator(".national-grid").evaluate((t) => t.parentElement!.scrollWidth - t.parentElement!.clientWidth);
    expect(hidden).toBeLessThanOrEqual(1);
  });

// The masthead is the same on every page (owner, 2027-01-01): nothing shifts between tabs.
for (const width of [375, 1024, 1280, 1440])
  test(`same masthead on every page: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const boxes = async (path: string) => {
      await page.goto(`/roshni-site/en/${path}`);
      const out = [];
      for (const s of ["header .logo", ".masthead-controls", ".dateline"]) {
        const b = (await page.locator(s).boundingBox())!;
        out.push([b.x, b.y, b.width].map(Math.round));
      }
      return out;
    };
    const home = await boxes("");
    for (const path of ["my-feeder/", "now/", "about/", "maker/"]) expect(await boxes(path), path).toEqual(home);
  });

test("on a phone the main story comes before the headlines", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/roshni-site/en/");
  const main = (await page.locator(".front-main").boundingBox())!;
  const latest = (await page.locator(".is-latest.news-rail").boundingBox())!;
  expect(latest.y).toBeGreaterThanOrEqual(main.y + main.height);
});

for (const theme of ["light", "dark"] as const)
  for (const [locale, width] of [["en", 375], ["ur", 375], ["en", 1200], ["ur", 1200], ["en", 1280], ["ur", 1280]] as const)
    test(`axe and no sideways scroll: ${locale} ${width}, ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem("roshni:theme", t);
        sessionStorage.setItem("roshni:intro", "1");
      }, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/roshni-site/${locale}/`);
      await expect(page.locator(".home-lead-mark")).toBeVisible();
      const r = await new AxeBuilder({ page }).include(".home-lead").include(".news-rail").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`)).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over).toBeLessThanOrEqual(0);
    });
