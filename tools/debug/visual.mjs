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
  await p.goto((process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77");
  await p.locator("nav button").first().click();
  await p.locator(".hud").waitFor({ timeout: 60000 });
  await p.addStyleTag({ content: ".hud, .tip {visibility:hidden!important}" });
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
      }) => {
        const { g, scene } = window.fog;
        const a = g.pets[0];
        g.time = time;
        g.tick += 60;
        g.weather = weather;
        g.room = g.blocks.find((b) => b.kind === kind);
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
        if (street)
          Object.assign(g.p, { x: 3.5, z: -1, y: 0, yaw: 1.38, pitch: -0.065 });
        if (kind)
          Object.assign(g.p, { x: 0, z: -5, y: 0, yaw: 0, pitch: 0.09 });
        const n = residentIndex
          ? g.people[residentIndex]
          : g.people.find((n) => n.id % 4 === 3);
        Object.defineProperty(g, "visiblePeople", {
          configurable: true,
          value: human ? [{ n, x: 6, z: 1, yaw: Math.PI, moving: walk }] : [],
        });
        if (human) a.x = -35;
        // Prime streamed assets and let rigs settle. Fixed clock offsets sample the same step.
        for (let i = 0; i < 8; i++) await window.frame();
        await scene.whenReadyAsync();
        for (let i = 0; i <= 18; i++) {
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
      time: name === "night" ? 780 : 0,
      weather: name === "rain" ? "雨" : "晴",
    });
  for (const kind of ["住宅", "超市", "寵物店"]) await shoot(kind, { kind });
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
  // Trigger impulse effects last to keep other frames independent of physics time.
  await shoot("Hurt", { pose: "Hurt", y: 0.42, angle: 1.2 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
