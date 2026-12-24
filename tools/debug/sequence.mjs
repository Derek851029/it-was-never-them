// Record one uninterrupted movement in the running city. Keep tick time and
// interpolation deterministic between screenshots without resetting the rig.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-webgpu"],
});
const dir = "docs/screens/pass2-" + process.argv[2] + "/sequence";
fs.mkdirSync(dir, { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION/.test(m.text())
    )
      errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto((process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77");
  await p.locator("nav button").first().click();
  await p.locator(".hud").waitFor({ timeout: 60000 });
  await p.addStyleTag({
    content:
      ".dot,.clock,.quick,.mission,.hud,.tip{visibility:hidden!important}",
  });
  await p.evaluate(async () => {
    const { g, engine, scene } = window.fog;
    g.step = () => {};
    let dt = 0;
    engine.getDeltaTime = () => dt;
    engine.setHardwareScalingLevel(1);
    engine.setHardwareScalingLevel = () => {};
    const a = g.pets[0];
    Object.assign(a, {
      breed: 1,
      goal: "Idle",
      x: 0,
      z: 0,
      yaw: Math.PI / 2,
      stage: a.immune ? "Immune" : "Healthy",
      scale: 1,
      tint: 1,
      speed: 0,
    });
    const tick = async (advance) => {
      dt = advance ? 1000 / 60 : 0;
      if (advance) g.time += 1 / 60;
      Object.assign(g.p, { x: a.x, z: a.z - 1.38, y: -1.21, yaw: 0, pitch: 0 });
      await new Promise((resolve) =>
        scene.onAfterRenderObservable.addOnce(() => resolve()),
      );
      dt = 0;
    };
    for (let i = 0; i < 45; i++) await tick(true);
    await scene.whenReadyAsync();
    const root = scene.transformNodes.find(
      (n) => n.metadata?.animalId === a.id,
    );
    if (!root) throw Error("no animal");
    window.recordStep = async (clip, step) => {
      for (let i = 0; i < 4; i++) {
        a.speed = clip === "Walk" ? 1.15 : clip === "Run" ? 3.5 : 0;
        a.goal = clip === "Turn" ? "Idle" : clip;
        if (clip === "Turn")
          a.yaw = Math.PI / 2 + (Math.PI * (step * 4 + i + 1)) / 48;
        a.x += (Math.sin(a.yaw) * a.speed) / 60;
        a.z += (Math.cos(a.yaw) * a.speed) / 60;
        await tick(true);
      }
      if (root.isDisposed()) throw Error("unexpected actor reset");
      return [g.time, a.x, a.z, root.rotation.y];
    };
  });
  const frames = [];
  for (const clip of ["Walk", "Run", "Turn", "Sit", "Sleep"])
    for (let step = 0; step < 12; step++) {
      const pose = await p.evaluate(
        ([name, i]) => window.recordStep(name, i),
        [clip, step],
      );
      const name = clip + step + ".jpg";
      await p.screenshot({ path: dir + "/" + name, quality: 85 });
      frames.push({ name, pose });
    }
  fs.writeFileSync(dir + "/frames.json", JSON.stringify(frames, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
