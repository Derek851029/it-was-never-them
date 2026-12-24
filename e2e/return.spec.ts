import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
test("return order leaves a moving visible companion, then the same companion enters home", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    const { g } = window.fog;
    g.story.level = 1;
    g.pets[0].command = "wait";
    Object.assign(g.p, { x: 1, z: -4, pitch: 0.27, yaw: 0.12 });
  });
  await page.keyboard.press("k");
  await page.getByRole("button", { name: "返回據點" }).click();
  await expect(page.locator("article")).toContainText("返家途中");
  await page.keyboard.press("k");
  await page.waitForFunction(() => window.fog.g.pets[0].x < 5);
  const result = await page.evaluate(() => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    return [
      g.pets[0].room,
      scene.transformNodes.filter((n) => n.metadata?.animalId === 0).length,
    ];
  });
  expect(result).toEqual([-1, 1]);
  await page.screenshot({ path: "test-results/return.jpg" });
  await page.waitForFunction(
    () => window.fog.g.pets[0].command === "home",
    null,
    { timeout: 18000 },
  );
  expect(await page.evaluate(() => window.fog.g.pets[0].room)).toBe(0);
  expect(errors).toEqual([]);
});
