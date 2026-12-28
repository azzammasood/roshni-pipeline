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
