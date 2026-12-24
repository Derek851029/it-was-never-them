import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
test("repeated room and street transitions release cloned resources", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=9");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  const history = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    const a = g.pets[1],
      room = g.blocks[a.room];
    const stable = () =>
      new Promise<void>((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
    const rows = [];
    for (let i = 0; i < 8; i++) {
      Object.assign(g.p, room.door);
      g.key("e");
      await stable();
      if (g.pets[1] !== a || g.room !== room) throw Error("lost identity");
      g.key("q");
      Object.assign(g.p, { x: 4, z: -1 });
      await stable();
      rows.push([
        scene.meshes.length,
        scene.materials.length,
        scene.skeletons.length,
        scene.animationGroups.length,
        scene.textures.length,
        scene.morphTargetManagers.length,
      ]);
    }
    return rows;
  });
  console.log("resource counts", history);
  expect(history[7]).toEqual(history[1]);
  expect(errors).toEqual([]);
});

test("first draw and streamed rooms share the complete scene light budget", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION/i.test(m.text())
    )
      errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  const result = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    const rendered = () =>
      new Promise<void>((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
    const limits = () => {
      const values = new Set<number>();
      for (const m of scene.materials) {
        if (
          (m.name.startsWith("district/") ||
            m.name === "lettering" ||
            m.name.startsWith("food")) &&
          "maxSimultaneousLights" in m &&
          typeof m.maxSimultaneousLights === "number"
        )
          values.add(m.maxSimultaneousLights);
      }
      return [...values];
    };
    await rendered();
    const before = limits();
    g.travel(g.blocks.find((b) => b.kind === "寵物店")!);
    await rendered();
    const during = limits();
    for (
      let i = 0;
      i < 180 && !scene.materials.some((m) => m.name.startsWith("food"));
      i++
    )
      await rendered();
    const food = scene.materials.some((m) => m.name.startsWith("food"));
    const loaded = limits();
    g.travel();
    await rendered();
    return {
      expected: scene.lights.length,
      before,
      during,
      loaded,
      after: limits(),
      food,
    };
  });
  expect(result.food).toBe(true);
  expect(result.expected).toBe(5);
  for (const phase of [
    result.before,
    result.during,
    result.loaded,
    result.after,
  ])
    expect(phase).toEqual([result.expected]);
  expect(errors).toEqual([]);
});
