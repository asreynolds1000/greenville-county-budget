import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PATH = "/new-spending/";

for (const width of [320, 390, 1440]) {
  test(`${PATH} fits and finishes its animations at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where did all the new spending go?");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // Every chart starts hidden and must show once it scrolls into view.
    await expect(page.locator(".story .wait").first()).toBeAttached();
    for (const figure of await page.locator(".story .an, .story #nb").all()) {
      if (await figure.isVisible()) await figure.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await expect(figure).not.toHaveClass(/wait/);
    }
    expect(errors).toEqual([]);
  });
}

test("the slider shows the answer and claims a guess only when the reader made one", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("button", { name: "Show the answer" }).click();
  const answer = page.locator("#ans");
  await expect(answer).toHaveText(/^Going by the prices families pay, about 13¢ was left/);
  await page.getByRole("button", { name: "Start over" }).click();
  await page.locator("#gs").fill("70");
  await page.getByRole("button", { name: "Show the answer" }).click();
  await expect(answer).toHaveText(/^That's 57¢ less than you guessed/);
});

test("no other page points readers to the draft", async ({ page, request }) => {
  for (const path of ["/", "/about/"]) {
    await page.goto(path);
    await expect(page.locator('a[href*="new-spending"]')).toHaveCount(0);
  }
  for (const path of ["/sitemap.xml", "/llms.txt"]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    expect(await response.text()).not.toContain("new-spending");
  }
  await page.goto(PATH);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("every chart appears on a short, zoomed screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto(PATH);
  await expect(page.locator(".story .wait").first()).toBeAttached();
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 120) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(20);
  }
  await expect(page.locator(".story .wait")).toHaveCount(0);
});

test("print shows every chart, source list and table, then closes them again", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator(".story .wait").first()).toBeAttached();
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  await expect(page.locator(".story .wait")).toHaveCount(0);
  await expect(page.locator(".story details:not([open])")).toHaveCount(0);
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  await expect(page.locator(".story details[open]")).toHaveCount(0);
});

test("a chart label goes away when the reader scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(PATH);
  const point = page.locator(".story [data-tip]:visible").first();
  await point.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  await point.dispatchEvent("pointermove", { clientX: 100, clientY: 300 });
  await expect(page.locator("#tip")).toHaveCSS("opacity", "1");
  await page.evaluate(() => scrollBy(0, 300));
  await expect(page.locator("#tip")).toHaveCSS("opacity", "0");
});

test("the opened tables and source lists are accessible on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(PATH);
  await page.evaluate(() => document.querySelectorAll("details").forEach((el) => { el.open = true; }));
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
});

test("tabbing to a chart point off the screen shows its label", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(PATH);
  await expect(page.locator(".story .wait").first()).toBeAttached();
  for (let i = 0; i < 60; i += 1) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.hasAttribute("data-tip"))) break;
  }
  await page.waitForTimeout(300);
  const text = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.tip);
  expect(text).toBeTruthy();
  await expect(page.locator("#tip")).toHaveCSS("opacity", "1");
  await expect(page.locator("#tip")).toHaveText(text!);
});

test("the slider keeps the reader's guess after the Back button", async ({ page }) => {
  await page.goto(PATH);
  await page.locator("#gs").fill("80");
  await page.goto("/about/");
  await page.goBack();
  const value = await page.locator("#gs").inputValue();
  await expect(page.locator("#go")).toHaveText(`${value}¢`);
});

test("printed charts keep their colors and tables keep their titles", async ({ page }) => {
  await page.goto(PATH);
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
  await expect(page.locator(".story .pen i").first()).toHaveCSS("print-color-adjust", "exact");
  for (const summary of await page.locator(".story details > summary").all()) await expect(summary).toBeVisible();
});

test("charts stay visible in high-contrast mode", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(PATH);
  await expect(page.locator(".story .box").first()).toHaveCSS("forced-color-adjust", "none");
});
