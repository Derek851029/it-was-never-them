import { test, expect } from "@playwright/test";
import type { Game } from "../packages/simulation";
declare global {
  interface Window {
    fog: { g: Game; refresh: () => void };
  }
}
test("door projection, interior and streaming", async ({ page }) => {
  await page.goto("/?seed=42");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  for (const name of ["超市", "住宅", "住所", "寵物店", "公園"]) {
    await page.evaluate((kind) => {
      const g = window.fog.g,
        b = g.blocks.find((b) => b.kind === kind)!;
      Object.assign(g.p, b.door, { yaw: 0 });
    }, name);
    await page.keyboard.press("e");
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.fog.g.loaded)).toBe(
      name === "公園"
        ? await page.evaluate(
            () =>
              window.fog.g.blocks.filter(
                (b) =>
                  Math.hypot(window.fog.g.p.x - b.x, window.fog.g.p.z - b.z) <
                  55,
              ).length,
          )
        : 1,
    );
    await page.screenshot({ path: "test-results/" + name + ".jpg" });
    await page.keyboard.press("q");
    expect(await page.evaluate(() => window.fog.g.room)).toBeUndefined();
  }
});
