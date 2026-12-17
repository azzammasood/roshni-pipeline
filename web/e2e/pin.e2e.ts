// A pin belongs to one visitor's browser. Opening a feeder page (often a link someone else shared)
// must never pin it: only the visitor's own click does.
import { expect, test } from "@playwright/test";

const FEEDER = "/roshni-site/en/feeder/iesco-attock-012001/";
const pinned = (page: import("@playwright/test").Page) =>
  page.evaluate(() => localStorage.getItem("roshni:feeder"));

test("opening a shared feeder link does not pin it", async ({ page }) => {
  await page.goto(FEEDER);
  const button = page.getByRole("button", { name: "Pin to home page" });
  await expect(button).toBeVisible();
  expect(await pinned(page)).toBeNull();
});

test("a click pins the feeder, and only in this browser", async ({ page, browser }) => {
  await page.goto(FEEDER);
  await page.getByRole("button", { name: "Pin to home page" }).click();
  await expect(page.getByRole("button", { name: "Pinned to home page: unpin" })).toBeVisible();
  expect(await pinned(page)).toBe("iesco:attock:012001");

  // Another visitor (a fresh browser context) opening the same link sees no pin.
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await theirs.goto(FEEDER);
  await expect(theirs.getByRole("button", { name: "Pin to home page" })).toBeVisible();
  expect(await pinned(theirs)).toBeNull();
  await other.close();
});
