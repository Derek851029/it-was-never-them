import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
test("real input, rig, rain and disposal", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("/");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(1100);
  const seed = await page.evaluate(() => window.fog.g.seed);
  const sample = () =>
    page.evaluate(async () => {
      const { scene, engine } = window.fog as typeof window.fog & {
        scene: Scene;
        engine: AbstractEngine;
      };
      const times: number[] = [],
        poses: number[] = [];
      const start = performance.now();
      for (let i = 0; i < 80; i++) {
        const t = performance.now();
        await new Promise(requestAnimationFrame);
        times.push(performance.now() - t);
        const head = scene.getTransformNodeByName("head");
        if (head?.rotationQuaternion) poses.push(head.rotationQuaternion.x);
      }
      return {
        fps: 80000 / (performance.now() - start),
        mean: times.reduce((a, b) => a + b) / times.length,
        p95: times.sort((a, b) => a - b)[75],
        meshes: scene.meshes.length,
        active: scene.getActiveMeshes().length,
        materials: scene.materials.length,
        textures: scene.textures.length,
        rigs: scene.skeletons.length,
        animations: scene.animationGroups.length,
        head: new Set(poses).size,
        backend: engine.name,
        size: [engine.getRenderWidth(), engine.getRenderHeight()],
        chunks: window.fog.g.loaded,
      };
    });
  const metrics = await sample();
  console.log("street benchmark", JSON.stringify(metrics));
  expect(metrics.head).toBeGreaterThan(5);
  expect(metrics.rigs).toBeGreaterThanOrEqual(1);
  await page.keyboard.down("w");
  await expect
    .poll(() => page.evaluate(() => window.fog.g.door?.kind), { timeout: 8000 })
    .toBe("超市");
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await expect(page.locator("h2")).toHaveText("商店");
  await page.keyboard.press("Escape");
  await page.keyboard.press("q");
  await page.evaluate(() => {
    window.fog.g.weather = "雨";
    window.fog.g.time = 780;
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "test-results/night.jpg" });
  console.log("rain benchmark", JSON.stringify(await sample()));
  await page.keyboard.press("F3");
  await expect(page.locator("h2")).toHaveText("Debug");
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const { g } = window.fog;
    Object.assign(g.p, { x: 4, z: -1, yaw: 0.79, pitch: 0.32 });
    g.time = 0;
    g.weather = "晴";
    g.notice = 0;
  });
  for (let breed = 0; breed < 9; breed++) {
    await page.evaluate((i) => {
      const a = window.fog.g.pets[0];
      Object.assign(a, { breed: i, x: 6, z: 1, yaw: 3.92 });
    }, breed);
    await page.waitForTimeout(320);
    await page.screenshot({
      path: "test-results/pet" + breed + ".jpg",
      clip: { x: 452, y: 270, width: 360, height: 360 },
    });
  }
  const old = await page.evaluateHandle(
    () => (window.fog as typeof window.fog & { scene: Scene }).scene,
  );
  const shaders = await old.evaluateHandle((s) =>
    Object.values(
      Reflect.get(s.getEngine(), "_compiledEffects") as Record<
        string,
        { isDisposed: boolean }
      >,
    ),
  );
  expect(
    await shaders.evaluate(
      (effects) => effects.filter((e) => !e.isDisposed).length,
    ),
  ).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await page.getByText("重新開始").click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  expect(await old.evaluate((s) => s.isDisposed && s.meshes.length === 0)).toBe(
    true,
  );
  expect(
    await shaders.evaluate((effects) => effects.every((e) => e.isDisposed)),
  ).toBe(true);
  await shaders.dispose();
  await old.dispose();
  expect(await page.evaluate(() => window.fog.g.seed)).not.toBe(seed);
  expect(await page.evaluate(() => window.fog.g.fed.size)).toBe(0);
  await page.reload();
  await expect(page.locator("nav")).toBeVisible();
  expect(errors).toEqual([]);
});
