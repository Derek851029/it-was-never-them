import { test, expect } from "@playwright/test";
test("morph and death", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.getByText("原版短篇").click();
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
  const size = await page.evaluate(() => {
    const scene = Reflect.get(window.fog, "scene");
    const body = scene.getNodeByName("split crest");
    let rig = body?.parent;
    while (rig && rig.name !== "animal") rig = rig.parent;
    return {
      id: rig?.metadata.animalId,
      scale: rig?.scaling.y / window.fog.g.pets[1].scale,
      mouth: scene.getMeshByName("echo maw")?.isEnabled(),
    };
  });
  expect(size.id).toBe(1);
  expect(size.scale).toBeGreaterThan(1.5);
  expect(size.mouth).toBe(true);
  const started = Date.now();
  await page.evaluate(() => {
    const g = window.fog.g;
    for (let i = 0; i < 1200; i++) g.step(1 / 60);
    window.fog.refresh();
  });
  await expect(page.locator(".last-bite")).toBeVisible();
  await expect(page.locator("h2")).toHaveCount(0);
  await expect(page.locator(".hud")).toHaveCount(0);
  const frozen = await page.evaluate(() => window.fog.g.time);
  await page.keyboard.press("Escape");
  await page.keyboard.press("q");
  await page.waitForFunction(
    () => (window.fog?.g.fatalBite?.progress ?? 0) >= 0.31,
  );
  await page.screenshot({ path: "test-results/last-bite.jpg" });
  expect(
    await page.evaluate(() => {
      const { g } = window.fog;
      return [
        g.time,
        g.fatalBite?.id,
        g.panel,
        g.local === g.pets[1].home,
        g.p.hp,
      ];
    }),
  ).toEqual([frozen, 1, "", true, 0]);
  await expect(page.locator("h2")).toHaveText("迷失霧港");
  expect(Date.now() - started).toBeGreaterThanOrEqual(1300);
  await expect(page.locator("canvas")).toHaveCount(0);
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
  expect(errors).toEqual([]);
});
