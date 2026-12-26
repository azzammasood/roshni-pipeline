// The home page lead: one sentence about Pakistan, its number explained under the company grid, and
// accessibility in both languages and themes.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("one national sentence, with its year and source under the grid", async ({ page }) => {
  await page.goto("/roshni-site/en/");
  await expect(page.locator(".home-lead")).toHaveText(
    "On an average day, Pakistan loses 3.2 hours of power to load shedding.",
  );
  await expect(page.getByText("is the average for FY 2024-25")).toBeVisible();
});

for (const theme of ["light", "dark"] as const)
  for (const [locale, width] of [["en", 375], ["ur", 375], ["en", 1200], ["ur", 1200]] as const)
    test(`axe and no sideways scroll: ${locale} ${width}, ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem("roshni:theme", t);
        sessionStorage.setItem("roshni:intro", "1");
      }, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/roshni-site/${locale}/`);
      await expect(page.locator(".home-lead-mark")).toBeVisible();
      const r = await new AxeBuilder({ page }).include(".home-lead").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`)).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over).toBeLessThanOrEqual(0);
    });
