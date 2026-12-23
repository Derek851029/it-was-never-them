import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
test("a delayed LOD keeps moving and retains identity and morph across both swaps", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /INVALID_OPERATION|GPUValidationError|uncaptured error/i.test(m.text())
    )
      errors.push(m.text());
  });
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const stats = () =>
    page.evaluate(() => {
      const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
      const roots = scene.transformNodes.filter(
        (n) => n.metadata?.animalId === g.pets[0].id,
      );
      const coat = roots[0]?.getChildMeshes().find((m) => m.name === "coat");
      return {
        count: roots.length,
        x: roots[0]?.position.x,
        vertices: coat?.getTotalVertices(),
        change: coat?.morphTargetManager?.getTarget(0).influence,
      };
    });
  await page.evaluate(() => {
    const { g } = window.fog;
    g.step = () => {};
    Object.assign(g.pets[0], {
      x: 6,
      z: 1,
      goal: "Walk",
      speed: 1.15,
      stage: "Changing",
      next: g.time + 1.9,
    });
    Object.assign(g.p, { x: 6, z: -1 });
  });
  await expect.poll(async () => (await stats()).change).toBeCloseTo(0.5);
  const near = await stats();
  const requested = page.waitForRequest(/\/far\d\.glb$/);
  await page.route(/\/far\d\.glb$/, async (route) => {
    await hold;
    await route.continue();
  });
  try {
    await page.evaluate(() => {
      window.fog.g.p.z = -15;
    });
    await requested;
    await page.evaluate(() => {
      window.fog.g.pets[0].x = 7.3;
    });
    await expect.poll(async () => (await stats()).x).toBeCloseTo(7.3);
    expect((await stats()).vertices).toBe(near.vertices);
  } finally {
    release();
  }
  await expect
    .poll(async () => (await stats()).vertices, { timeout: 15000 })
    .toBeLessThan(near.vertices!);
  expect(await stats()).toMatchObject({ count: 1, x: 7.3 });
  expect((await stats()).change).toBeCloseTo(0.5);
  await page.evaluate(() => {
    window.fog.g.p.z = -1;
  });
  await expect.poll(stats).toEqual({ ...near, x: 7.3 });
  expect(errors).toEqual([]);
});
