// The home page lead: a live count from K-Electric's schedule (three fixture feeders), the model's
// sentence only on its own day, the pinned feeder, and accessibility in both languages and themes.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const DIGEST = "**/data/v1/ask/digest.json";
const digest = (page: Page, date: string) =>
  page.route(DIGEST, (r) =>
    r.fulfill({ json: { date, text: "A sentence by the model.", narrated_by: "groq/test-model" } }),
  );
const lead = (page: Page) => page.locator(".home-lead");
const NOW = new Date("2026-12-25T14:00:00Z"); // 19:00 in Karachi

test("counts the feeders scheduled dark now, and moves with the clock", async ({ page }) => {
  await page.clock.install({ time: NOW });
  await digest(page, "2026-12-25");
  await page.goto("/roshni-site/en/");
  await expect(lead(page).getByRole("heading", { level: 2 })).toContainText("scheduled dark right now");
  await expect(lead(page).locator(".home-lead-tag")).toContainText("19:00");
  await page.clock.runFor("30:00");
  await expect(lead(page).locator(".home-lead-tag")).toContainText("19:30");
  await expect(lead(page)).toContainText("A sentence by the model.");
});

test("a sentence written by code is shown without crediting a model", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.route(DIGEST, (r) =>
    r.fulfill({ json: { date: "2026-12-25", text: "A sentence by code.", narrated_by: "" } }),
  );
  await page.goto("/roshni-site/en/");
  await expect(lead(page)).toContainText("A sentence by code.");
  await lead(page).locator("summary").click();
  await expect(lead(page)).not.toContainText("was written by");
});

test("an old sentence is never shown as today's", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await digest(page, "2026-12-24");
  await page.goto("/roshni-site/en/");
  await expect(lead(page)).toContainText("does not cover today yet");
  await expect(lead(page)).not.toContainText("A sentence by the model.");
});

test("a pinned feeder shows its own scheduled window", async ({ page }) => {
  await page.goto("/roshni-site/en/");
  await expect(lead(page).getByRole("link", { name: "Find my feeder" })).toBeVisible();
  const id = await page.evaluate(async () => {
    const d = await (await fetch("/roshni-site/data/v1/feeders.json")).json();
    const f = d.data.find((x: { source: string }) => x.source === "kelectric");
    localStorage.setItem("roshni:feeder", f.feeder_id);
    return f.name as string;
  });
  await page.reload();
  await expect(lead(page)).toContainText(id);
  await expect(lead(page).getByRole("link", { name: "See its full day" })).toBeVisible();
});

for (const theme of ["light", "dark"] as const)
  for (const [locale, width] of [["en", 375], ["ur", 375], ["en", 1200]] as const)
    test(`axe and no sideways scroll: ${locale} ${width}, ${theme}`, async ({ page }) => {
      await page.addInitScript((t) => {
        localStorage.setItem("roshni:theme", t);
        sessionStorage.setItem("roshni:intro", "1");
      }, theme);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/roshni-site/${locale}/`);
      await expect(lead(page).locator(".home-lead-tag")).toBeVisible();
      await lead(page).locator("summary").click();
      const r = await new AxeBuilder({ page }).include(".home-lead").withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`)).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over).toBeLessThanOrEqual(0);
    });
