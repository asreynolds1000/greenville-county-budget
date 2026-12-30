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

test("the slider and charts work after arriving from the home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Where did all the new spending go/ }).click();
  await page.waitForURL(PATH);
  await page.getByRole("button", { name: "Show the answer" }).click();
  await expect(page.locator("#ans")).toHaveText(/about 13¢ was left/);
});
