import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const [label = "after", api = "WebGPU", filter = "."] = process.argv.slice(2);
const folder = "docs/screens/" + label;
fs.mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-webgpu"],
});
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION|uncaptured error/i.test(m.text())
    ) {
      console.error(m.text());
      errors.push(m.text());
    }
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  if (api === "WebGL")
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "gpu", { value: undefined }),
    );
  await p.goto(
    (process.env.GAME_URL ?? "http://127.0.0.1:5185") +
      "/?seed=" +
      (process.env.SEED ?? "77"),
  );
  await p.locator("nav button").first().click();
  await p.locator(".hud").waitFor({ timeout: 60000 });
  await p.addStyleTag({
    content:
      ".dot,.clock,.quick,.mission,.hud, .tip {visibility:hidden!important}",
  });
  assert.equal(
    await p.evaluate(() => {
      const { g, scene, engine } = window.fog;
      // Use the live render loop with fixed simulation inputs and fixed resolution.
      g.step = () => {};
      engine.setHardwareScalingLevel(1);
      engine.setHardwareScalingLevel = () => {};
      window.frame = () =>
        new Promise((resolve) =>
          scene.onAfterRenderObservable.addOnce(() => resolve()),
        );
      return engine.name;
    }),
    api,
  );
  async function shoot(name, params) {
    if (!new RegExp(filter).test(name)) return;
    await p.evaluate(
      async ({
        breed = 1,
        angle = 0,
        d = 1.85,
        y = 0.56,
        pose = "Idle",
        change = 0,
        kind = "",
        time = 0,
        weather = "晴",
        street = false,
        human = false,
        walk = false,
        residentIndex = 0,
        wardrobe = -1,
        talk = false,
        house = 0,
        park = false,
        group = false,
      }) => {
        const { g, scene } = window.fog;
        const a = g.pets[0];
        g.time = time;
        g.tick += 60;
        g.weather = weather;
        g.room = g.blocks.filter((b) => b.kind === kind)[house];
        Object.assign(g.p, {
          x: 6 + d * Math.sin(angle),
          y: y - 1.63,
          z: 1 - d * Math.cos(angle),
          yaw: -angle,
          pitch: 0,
        });
        Object.assign(a, {
          x: 6,
          z: 1,
          yaw: Math.PI,
          breed,
          goal: pose,
          speed:
            pose === "Run" ? 3.5 : ["Walk", "Follow"].includes(pose) ? 1.15 : 0,
          scale: 1,
          tint: 1,
          stage: change ? "Changing" : "Healthy",
          next: time + (1 - change) * 3.8,
        });
        if (group) {
          const pack = g.pets.slice(0, 8);
          for (const [k, dog] of pack.entries())
            Object.assign(dog, {
              x: -3.9 + k * 1.1,
              z: 1,
              yaw: Math.PI - 0.5,
              breed: k,
              goal: "Idle",
              speed: 0,
              scale: 1,
              tint: 1,
              stage: dog.immune ? "Immune" : "Healthy",
              room: -1,
            });
          Object.assign(g.p, { x: 0, z: -4.65, y: -0.45, yaw: 0, pitch: 0.14 });
        }
        if (park) {
          const b = g.blocks.find((b) => b.kind === "公園");
          Object.assign(g.p, {
            x: b.x,
            z: b.z - b.dir * 7.25,
            y: 0,
            yaw: b.dir < 0 ? Math.PI : 0,
            pitch: 0.03,
          });
        }
        if (street)
          Object.assign(g.p, { x: 3.5, z: -1, y: 0, yaw: 1.38, pitch: -0.065 });
        if (kind)
          Object.assign(g.p, { x: 0, z: -5, y: 0, yaw: 0, pitch: 0.09 });
        const n = residentIndex
          ? g.people[residentIndex]
          : g.people.find((n) => n.id % 4 === 3);
        if (wardrobe >= 0) {
          const { appearance } = await import("/packages/engine/neighbors.ts");
          let id = 100;
          while (appearance(g.seed, id).style !== wardrobe) id++;
          if (!g.people.some((r) => r.id === id)) g.people.push({ ...n, id });
          residentIndex = g.people.findIndex((r) => r.id === id);
          g.people[residentIndex].alert = talk ? 75 : 0;
        }
        Object.defineProperty(g, "visiblePeople", {
          configurable: true,
          value: human
            ? [
                {
                  n: wardrobe >= 0 ? g.people[residentIndex] : n,
                  x: 6,
                  z: 1,
                  yaw: Math.PI,
                  moving: walk,
                },
              ]
            : [],
        });
        if (human) a.x = -35;
        const gait = !human && ["Walk", "Run", "Follow"].includes(pose);
        // The live mixer reads displacement. Start upstream of the marker
        // and follow the animal during its final approach to the camera.
        const cameraZ = g.p.z;
        if (gait) {
          a.z = 1 + (36 / 60) * a.speed;
          g.p.z = cameraZ + a.z - 1;
        }
        // Prime streamed assets and let rigs settle. Fixed clock offsets sample the same step.
        for (let i = 0; i < 8; i++) await window.frame();
        await scene.whenReadyAsync();
        for (let i = 0; i <= (group ? 60 : 36); i++) {
          if (gait) {
            a.z = 1 + ((36 - i) / 60) * a.speed;
            g.p.z = cameraZ + a.z - 1;
          }
          g.time = time + i / 60;
          a.next = g.time + (1 - change) * 3.8;
          await window.frame();
        }
        await scene.whenReadyAsync();
        await window.frame();
      },
      params,
    );
    const path = folder + "/" + name + (api === "WebGPU" ? "" : "-gl") + ".jpg";
    await p.screenshot({ path, quality: 92 });
    console.log(path);
  }
  for (const name of ["day", "night", "rain"])
    await shoot(name, {
      street: true,
      time: name === "night" ? 480 : 0,
      weather: name === "rain" ? "雨" : "晴",
    });
  for (const kind of ["住宅", "超市", "寵物店", "工廠", "倉庫", "五金行"])
    await shoot(kind, { kind });
  for (let breed = 0; breed < 9; breed++) {
    const y = [0.62, 0.56, 0.58, 0.39, 0.49, 0.6, 0.64, 0.62, 0.32][breed];
    if (process.argv.includes("--postures"))
      for (const pose of ["Sit", "Sleep", "Eat"])
        await shoot("pet" + breed + pose, {
          breed,
          y: y * 0.56,
          d: breed === 8 ? 0.98 : breed === 3 || breed === 4 ? 1.27 : 1.6,
          angle: Math.PI / 2,
          pose,
        });
    const size = [0.83, 0.66, 0.73, 0.49, 0.49, 0.76, 0.83, 0.79, 0.36][breed];
    await shoot("pet" + breed + "-back", {
      breed,
      y: y * 0.78,
      d: size * 1.96,
      angle: Math.PI,
    });
    await shoot("pet" + breed + "-detail", {
      breed,
      y: size * 0.81,
      d: size * (breed === 3 ? 1.59 : 1.21),
      angle: 0.31,
    });
    await shoot("pet" + breed + "-front", {
      breed,
      y,
      d: breed === 8 ? 0.74 : 1.16,
    });
    await shoot("pet" + breed + "-side", {
      breed,
      y: y * 0.78,
      angle: Math.PI / 2,
      d: breed === 8 ? 1.08 : 1.7,
    });
    await shoot("pet" + breed + "-body", {
      breed,
      y: y * 0.78,
      angle: 0.65,
      d: breed === 8 ? 1.23 : 1.95,
    });
  }
  for (const pose of [
    "Walk",
    "Run",
    "Sit",
    "Sleep",
    "Eat",
    "Drink",
    "Look",
    "Fear",
    "Bark",
    "Follow",
    "Interact",
  ])
    await shoot(pose, { pose, y: 0.42, angle: 1.2 });
  for (const change of [0, 0.25, 0.5, 0.75, 1])
    await shoot("change" + change * 100, {
      change,
      y: 0.66,
      angle: 0.94,
      d: 2.25,
    });
  for (const d of [5, 15]) await shoot("lod" + d, { d, angle: Math.PI / 2 });
  for (const name of ["front", "side", "walk"])
    await shoot("resident-" + name, {
      human: true,
      y: 1.04,
      d: 2.2,
      angle: name === "side" ? Math.PI / 2 : name === "walk" ? 0.8 : 0,
      walk: name === "walk",
    });
  for (let residentIndex = 1; residentIndex < 7; residentIndex++)
    await shoot("variant" + residentIndex, {
      human: true,
      y: 1.04,
      d: 2.2,
      residentIndex,
    });
  if (process.argv.includes("--wardrobe"))
    for (let wardrobe = 0; wardrobe < 18; wardrobe++)
      await shoot("look" + wardrobe, {
        human: true,
        wardrobe,
        y: 0.96,
        d: 2.06,
      });
  if (process.argv.includes("--wardrobe"))
    for (let k = 0; k < 6; k++) {
      await shoot("talk" + k, {
        human: true,
        wardrobe: 6 + k,
        talk: true,
        y: 1.42,
        d: 1.06,
        angle: 0.15,
      });
      await shoot("bag" + k, {
        human: true,
        wardrobe: 12 + k,
        walk: true,
        y: 1.05,
        d: 1.91,
        angle: 2.49,
      });
    }
  await shoot("park", { park: true });
  for (const house of [1, 2, 3])
    await shoot("flat" + house, { kind: "住宅", house });
  // Trigger impulse effects last to keep other frames independent of physics time.
  await shoot("Hurt", { pose: "Hurt", y: 0.42, angle: 1.2 });
  await shoot("lineup", { group: true });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
