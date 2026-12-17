// A pin belongs to one visitor's browser. Opening a feeder page or a shared link (often from
// someone else) must never pin it: only the visitor's own tap does. Share gives a QR code,
// WhatsApp and a copyable link that opens My feeder with that feeder and a one-tap Pin.
import { expect, test, type Page } from "@playwright/test";

const ID = "iesco:attock:012001";
const FEEDER = "/roshni-site/en/feeder/iesco-attock-012001/";
const SHARED = "/roshni-site/en/my-feeder/?pin=iesco-attock-012001";
const pinned = (page: Page) => page.evaluate(() => localStorage.getItem("roshni:feeder"));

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
  expect(await pinned(page)).toBe(ID);

  // Another visitor (a fresh browser context) opening the same link sees no pin.
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await theirs.goto(FEEDER);
  await expect(theirs.getByRole("button", { name: "Pin to home page" })).toBeVisible();
  expect(await pinned(theirs)).toBeNull();
  await other.close();
});

test("Share shows a QR code, WhatsApp and the link to this feeder", async ({ page }) => {
  await page.goto(FEEDER);
  await page.getByRole("button", { name: "Pin to home page" }).click();
  await page.goto("/roshni-site/en/my-feeder/");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("img", { name: "QR code with the link to QAZI ABAD" })).toBeVisible();
  const link = `http://localhost:4173${SHARED}`;
  await expect(page.locator(".share-panel code")).toHaveText(link);
  const wa = await page.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href");
  expect(wa?.startsWith("https://wa.me/?text=")).toBe(true);
  expect(decodeURIComponent(wa!.slice("https://wa.me/?text=".length))).toContain(link);
});

test("a shared link shows the feeder and pins it only on a tap", async ({ page }) => {
  await page.goto(SHARED);
  const note = page.getByRole("complementary", { name: "Shared with you" });
  await expect(note).toBeVisible();
  await expect(page.locator("#lead")).toContainText("QAZI ABAD");
  expect(await pinned(page)).toBeNull();

  await note.getByRole("button", { name: "Pin this feeder" }).click();
  expect(await pinned(page)).toBe(ID);
  await expect(note).toBeHidden();
  expect(new URL(page.url()).search).toBe("");
});

test("a visitor with a pin can keep their own feeder", async ({ page }) => {
  await page.goto("/roshni-site/en/");
  await page.evaluate(() => localStorage.setItem("roshni:feeder", "iesco:attock:012023"));
  await page.goto(SHARED);
  const note = page.getByRole("complementary", { name: "Shared with you" });
  await note.getByRole("button", { name: "Keep my own feeder" }).click();
  await expect(note).toBeHidden();
  await expect(page.locator("#lead")).toContainText("SHAFI CHOHAN");
  expect(await pinned(page)).toBe("iesco:attock:012023");
});
