import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
test("a doorway preserves static batches, hides inactive rooms and evicts the last room after leaving its block", async ({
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
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const result = await page.evaluate(async () => {
    const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
    const frame = () =>
      new Promise<void>((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
    const house = g.blocks.find((b) => b.house)!;
    Object.assign(g.p, house.door);
    await frame();
    const street = scene.transformNodes.filter((n) => n.name === "block");
    if (street.length < 2) throw Error("street missing");
    g.key("e");
    for (let j = 0; j < 150 && !scene.getMeshByName("sofa"); j++) await frame();
    const sofa = scene.getMeshByName("sofa")!;
    const id = g.near[0].id;
    const find = () =>
      scene.transformNodes.find((n) => n.metadata?.animalId === id);
    for (let j = 0; j < 150 && !find(); j++) await frame();
    const rig = find()!;
    if (!rig?.isEnabled()) throw Error("missing animal");
    const hidden = street.every((n) => !n.isEnabled() && !n.isDisposed());
    const active = sofa.isEnabled() && g.loaded === 1;
    g.key("q");
    await frame();
    const outside =
      !sofa.isEnabled() &&
      !rig.isEnabled() &&
      street.every((n) => n.isEnabled() && !n.isDisposed());
    g.key("e");
    await frame();
    const reuse =
      find() === rig &&
      rig.isEnabled() &&
      scene.getMeshByName("sofa") === sofa &&
      !sofa.isDisposed() &&
      sofa.isEnabled();
    g.key("q");
    Object.assign(g.p, { x: 40, z: 0 });
    await frame();
    return {
      hidden,
      active,
      outside,
      reuse,
      evicted: sofa.isDisposed() && rig.isDisposed(),
    };
  });
  expect(result).toEqual({
    hidden: true,
    active: true,
    outside: true,
    reuse: true,
    evicted: true,
  });
  expect(errors).toEqual([]);
});

test("a follower walks to the shop, freezes on pause and uses one visible rig on either side", async ({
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
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const paused = await page.evaluate(() => {
    const { g } = window.fog;
    const dog = g.pets[0],
      shop = g.blocks.find((b) => b.kind === "超市")!;
    Object.assign(g.p, shop.door);
    Object.assign(dog, {
      x: shop.door.x,
      z: shop.door.z - 2,
      trust: 80,
      room: -1,
    });
    g.key("t");
    g.key("e");
    g.key("escape");
    return {
      time: g.time,
      z: dog.z,
      room: dog.room,
      local: g.room?.kind,
      command: dog.command,
    };
  });
  expect(paused).toMatchObject({ room: -1, local: "超市", command: "follow" });
  await page.waitForTimeout(450);
  expect(
    await page.evaluate(() => {
      const { g } = window.fog;
      return [g.time, g.pets[0].z, g.pets[0].room];
    }),
  ).toEqual([paused.time, paused.z, -1]);
  await page.keyboard.press("Escape");
  for (const inside of [true, false]) {
    if (!inside) await page.keyboard.press("q");
    await page.waitForFunction(
      (inside) => {
        const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
        const dog = g.pets[0];
        const nodes = scene.transformNodes.filter(
          (n) => n.metadata?.animalId === dog.id,
        );
        if (
          !!g.room !== inside ||
          dog.room !== g.local ||
          nodes.length !== 1 ||
          !nodes[0].isEnabled()
        )
          return false;
        const { x, z } = nodes[0].position;
        return (
          Math.hypot(x - dog.x, z - dog.z) < 0.3 &&
          Math.hypot(x - g.p.x, z - g.p.z) < 2
        );
      },
      inside,
      { timeout: 15000 },
    );
  }
  expect(errors).toEqual([]);
});
