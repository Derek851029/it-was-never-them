import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";

test("streamed shop, home and street keep live assets, identity and stable buffers", async ({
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
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const rows = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    const frame = () =>
      new Promise<void>((r) =>
        scene.onAfterRenderObservable.addOnce(() => r()),
      );
    const snapshots = [];
    const animal = g.pets[0];
    g.step = () => {};
    for (let round = 0; round < 3; round++) {
      for (const [kind, marker] of [
        ["寵物店", "kibble:0"],
        ["超市", "market"],
        ["住宅", "sofa"],
        ["", "coat"],
      ]) {
        g.room = g.blocks.find((b) => b.kind === kind);
        Object.assign(g.p, { x: kind ? 0 : 6, z: kind ? -4 : -1, yaw: 0 });
        for (let i = 0; i < 120 && !scene.getMeshByName(marker); i++)
          await frame();
        if (!scene.getMeshByName(marker)) throw Error("Missing " + marker);
        await scene.whenReadyAsync();
        await frame();
        if (kind === "寵物店") {
          const bags = scene.meshes.filter(
            (m) => m.name.startsWith("kibble:") && m.getTotalVertices(),
          );
          if (
            bags.length !== 4 ||
            bags.some((m) => !m.isVerticesDataPresent("uv")) ||
            new Set(bags.map((m) => m.geometry)).size !== 4
          )
            throw Error("Missing independent bag geometry or UV");
        }
        if (!kind) {
          if (g.pets[0] !== animal) throw Error("Session identity lost");
          snapshots.push([
            scene.meshes.length,
            scene.skeletons.length,
            scene.morphTargetManagers.length,
            scene.materials.length,
            scene.textures.length,
            scene.animationGroups.length,
          ]);
        }
      }
    }
    return snapshots;
  });
  console.log("warm streamed resources", rows);
  expect(rows[2]).toEqual(rows[1]);
  expect(errors).toEqual([]);
});

test("park lawn repeats on both axes and follows the seeded block", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION/.test(m.text())
    )
      errors.push(m.text());
  });
  for (const seed of [77, 934]) {
    await page.goto("/?seed=" + seed);
    await page.locator("nav button").first().click();
    await page.locator(".hud").waitFor({ timeout: 60000 });
    const stats = await page.evaluate(async () => {
      const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
      g.step = () => {};
      const park = g.blocks.find((b) => b.kind === "公園")!;
      Object.assign(g.p, {
        x: park.x,
        z: park.z - park.dir * 7.25,
        y: 0,
        yaw: park.dir < 0 ? Math.PI : 0,
        pitch: 0.03,
      });
      for (let i = 0; i < 8; i++)
        await new Promise<void>((resolve) =>
          scene.onAfterRenderObservable.addOnce(() => resolve()),
        );
      await scene.whenReadyAsync();
      const lawn = scene.getMeshByName("grass")!;
      const texture = lawn.material!.getActiveTextures()[0];
      return {
        wrap: [texture.wrapU, texture.wrapV],
        x: lawn.getAbsolutePosition().x,
        park: park.x,
        tufts: scene.getMeshByName("tuft")?.isEnabled(),
      };
    });
    expect(stats.wrap).toEqual([1, 1]);
    expect(stats.x).toBeCloseTo(stats.park);
    expect(stats.tufts).toBe(true);
  }
  expect(errors).toEqual([]);
});
