import { test, expect } from "@playwright/test";
test("morph and death", async ({ page }) => {
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  await page.evaluate(() => {
    const g = window.fog.g;
    g.pack.bag[0] = 5;
    g.key("r");
    g.key("g");
    g.travel(g.blocks[g.pets[1].room]);
    g.p.x = -1;
    g.p.pitch = 0.3;
  });
  for (const key of ["r", "r", "f", "r", "f", "g"])
    await page.keyboard.press(key);
  await expect
    .poll(() => page.evaluate(() => window.fog.g.pets[1].stage))
    .toBe("Changing");
  await page.waitForTimeout(1600);
  await page.screenshot({ path: "test-results/morph.jpg" });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.pets[1].stage), {
      timeout: 20000,
    })
    .toBe("Transformed");
  await page.screenshot({ path: "test-results/hunt.jpg" });
  await page.evaluate(() => {
    const g = window.fog.g;
    for (let i = 0; i < 1200; i++) g.step(1 / 60);
    window.fog.refresh();
  });
  await expect(page.locator("h2")).toHaveText("迷失霧港");
  await page.screenshot({ path: "test-results/death.jpg" });
  await page.getByText("重新開始").click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 30000 });
  expect(await page.evaluate(() => window.fog.g.events.length)).toBe(0);
  await page.evaluate(() => {
    const g = window.fog.g;
    g.pack.bag[0] = 5;
    g.key("r");
    g.key("g");
    g.travel(g.blocks[g.pets[1].room]);
    g.p.x = -1;
    g.key("r");
    g.key("r");
    g.key("f");
    g.key("r");
    g.key("f");
    g.key("g");
    g.key("q");
    const a = g.pets[1];
    Object.assign(g.pets[0], { room: a.room, x: a.x, z: a.z });
    for (let i = 0; i < 60 * 150; i++) g.step(1 / 60);
  });
  expect(
    await page.evaluate(() =>
      window.fog.g.pets.slice(0, 3).map((a) => a.stage),
    ),
  ).toEqual(["Immune", "Transformed", "Transformed"]);
});
