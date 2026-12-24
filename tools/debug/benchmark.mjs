import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
if (process.argv.includes("--route") || process.argv.includes("--soak"))
  await import("./scenarios.mjs");
else await stationary();
async function stationary() {
  const results = [],
    errors = [];
  const api = process.argv.includes("--webgl") ? "WebGL" : "WebGPU";
  const browser = await chromium.launch({
    channel: "chrome",
    args: process.argv.includes("--webgl")
      ? ["--disable-webgpu", "--enable-precise-memory-info"]
      : ["--enable-unsafe-webgpu", "--enable-precise-memory-info"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    // Chrome versions differ in their handling of --disable-webgpu.
    // Hide the adapter only in this benchmark's page to measure real WebGL.
    if (process.argv.includes("--webgl")) {
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    }
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (
        m.type() === "error" ||
        /GPUValidationError|INVALID_OPERATION|uncaptured error/i.test(m.text())
      ) {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.addInitScript(() =>
      performance.setResourceTimingBufferSize(12000),
    );
    await page.goto(
      (process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77",
    );
    const start = performance.now();
    await page.locator("nav button").first().click();
    await page.locator(".hud").waitFor();
    const hudMs = performance.now() - start;
    await page.waitForTimeout(2500);
    const load = () =>
      page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .reduce((n, r) => n + r.transferSize, 0),
      );
    const startupBytes = await load();
    assert.equal(await page.evaluate(() => window.fog.engine.name), api);
    const qualities = process.argv.includes("--adaptive")
      ? [0, -1]
      : process.argv.includes("--low")
        ? [0.55]
        : [1, 0.8, 0.55];
    for (const quality of qualities)
      for (const weather of ["晴", "雨"]) {
        await page.evaluate((q) => {
          window.fog.g.config.quality = q;
        }, quality);
        await page.evaluate((w) => {
          window.fog.g.weather = w;
        }, weather);
        await page.waitForTimeout(1200);
        results.push({
          quality,
          weather,
          ...(await page.evaluate(async () => {
            const { engine, scene, g } = window.fog,
              times = [],
              draws = [],
              triangles = [];
            for (let i = 0; i < 300; i++) {
              const t = performance.now();
              await new Promise(requestAnimationFrame);
              times.push(performance.now() - t);
              draws.push(engine._drawCalls.current);
              triangles.push(scene.getActiveIndices() / 3);
            }
            const mean = times.reduce((sum, v) => sum + v, 0) / times.length;
            return {
              api: engine.name,
              detail: g.detail,
              assets: window.fog.assets?.(),
              meanDraws: draws.reduce((a, b) => a + b, 0) / draws.length,
              meanTriangles:
                triangles.reduce((a, b) => a + b, 0) / triangles.length,
              jsMB: performance.memory?.usedJSHeapSize / 1048576,
              mean,
              fps: 1000 / mean,
              p95: times.sort((a, b) => a - b)[284],
              p99: times[296],
              meshes: scene.meshes.length,
              visible: scene.getActiveMeshes().length,
              textures: scene.textures.length,
              materials: scene.materials.length,
              width: engine.getRenderWidth(),
              height: engine.getRenderHeight(),
              chunks: g.loaded,
            };
          })),
        });
        console.log(results.at(-1));
      }
    const transfers = await page.evaluate(async () => {
      const { scene, g } = window.fog,
        samples = [];
      g.step = () => {};
      const frame = () =>
        new Promise((resolve) =>
          scene.onAfterRenderObservable.addOnce(() => resolve()),
        );
      const saved = { ...g.p };
      for (const kind of ["住宅", "超市", "寵物店", "街道"]) {
        const start = performance.now();
        g.room = g.blocks.find((b) => b.kind === kind);
        Object.assign(g.p, g.room ? { x: 0, z: -5, y: 0, yaw: 0 } : saved);
        for (let j = 0; j < 4; j++) await frame();
        let last = 0;
        for (let j = 0; j < 300; j++) {
          const count = performance.getEntriesByType("resource").length;
          if (count !== last) {
            last = count;
          }
          await scene.whenReadyAsync();
          await frame();
          if (
            performance.getEntriesByType("resource").length === last &&
            j >= 8 &&
            scene.isReady()
          )
            break;
          if (j === 299) throw Error(kind);
        }
        samples.push({
          kind,
          ms: performance.now() - start,
          bytes: performance
            .getEntriesByType("resource")
            .reduce((n, r) => n + r.transferSize, 0),
        });
      }
      return samples;
    });
    if (errors.length) throw Error(errors.join("\n"));
    if (process.env.RUN)
      fs.writeFileSync(
        "docs/pass2/" + process.env.RUN + "-" + api + ".json",
        JSON.stringify(
          {
            chrome: browser.version(),
            hudMs,
            startupBytes,
            results,
            transfers,
          },
          null,
          2,
        ),
      );
  } finally {
    await browser.close();
  }
}
