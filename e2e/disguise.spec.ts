import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";

test("disguise leaves pose, eyes and shape identical until a clue, then deforms the same animal", async ({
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
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const samples = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    g.step = () => {};
    const frame = () =>
      new Promise<void>((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
    const a = g.pets[0];
    Object.assign(a, {
      goal: "Idle",
      stage: "Healthy",
      level: 0,
      speed: 0,
      x: 6,
      z: 1,
    });
    Object.assign(g.p, { x: 6, z: -1 });
    for (let i = 0; i < 6; i++) {
      g.time += 0.1;
      await frame();
    }
    const root = scene.transformNodes.find(
      (n) => n.metadata?.animalId === a.id,
    )!;
    const coat = root.getChildMeshes().find((n) => n.name === "coat")!;
    const iris = root.getChildMeshes().find((n) => n.name === "iris") ?? coat;
    const snapshot = async () => {
      await frame();
      if (root.isDisposed() || root.metadata.animalId !== a.id)
        throw Error("identity changed");
      return {
        pose: root
          .getChildTransformNodes()
          .map((n) => [
            n.name,
            n.rotationQuaternion?.asArray(),
            n.scaling.asArray(),
          ]),
        glow: (iris.material as PBRMaterial).emissiveColor.asArray(),
        morph: coat.morphTargetManager!.getTarget(0).influence,
      };
    };
    const healthy = await snapshot();
    a.level = 3;
    const disguised = await snapshot();
    a.visits = 2;
    g.fed.add(a.id);
    const repeat = await snapshot();
    a.clueUntil = g.time + 2;
    const clue = await snapshot();
    a.stage = "Changing";
    const progress = [];
    for (const amount of [0, 0.25, 0.5, 0.75, 1]) {
      a.next = g.time + (1 - amount) * 3.8;
      progress.push((await snapshot()).morph);
    }
    a.stage = "Healthy";
    a.level = 0;
    a.clueUntil = 0;
    a.goal = "Sleep";
    for (let i = 0; i < 7; i++) {
      g.time += 0.1;
      await frame();
    }
    const asleep = coat.morphTargetManager!.getTarget(1).influence;
    return { healthy, disguised, repeat, clue, progress, asleep };
  });
  expect(samples.asleep).toBeCloseTo(1);
  expect(samples.disguised).toEqual(samples.healthy);
  expect(samples.repeat).toEqual(samples.healthy);
  expect(samples.clue.glow[0]).toBeGreaterThan(samples.healthy.glow[0]);
  expect(samples.clue.pose).not.toEqual(samples.healthy.pose);
  samples.progress.forEach((value, i) => expect(value).toBeCloseTo(i / 4));
  expect(errors).toEqual([]);
});

test("room streaming restores the resident's own wardrobe and dimensions", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const samples = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    g.step = () => {};
    const residents = g.people.filter((p) => !p.away);
    const frame = () =>
      new Promise<void>((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
    const visit = async (id: number) => {
      g.room = g.blocks[id];
      await frame();
      for (let i = 0; i < 100; i++) {
        const root = scene.transformNodes.find(
          (n) => n.metadata?.residentId === id,
        );
        if (root)
          return {
            id: root.metadata.residentId,
            style: root.metadata.style,
            scale: root.scaling.asArray(),
            mesh: root.getChildMeshes().map((m) => m.getTotalVertices()),
          };
        await frame();
      }
      throw Error("resident did not stream");
    };
    return [
      await visit(residents[0].id),
      await visit(residents[1].id),
      await visit(residents[0].id),
    ];
  });
  expect(samples[0].id).not.toBe(samples[1].id);
  expect(samples[0].scale).not.toEqual(samples[1].scale);
  expect(samples[0].mesh.some((n) => n > 1000)).toBe(true);
  expect(samples[2]).toEqual(samples[0]);
});
