import { chromium } from "@playwright/test";
const errors = [];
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
  await page.goto(
    (process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77",
  );
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.waitForTimeout(2500);
  console.log(browser.version());
  for (const quality of [1, 0.8, 0.55])
    for (const weather of ["晴", "雨"]) {
      await page.evaluate((q) => {
        window.fog.g.config.quality = q;
      }, quality);
      await page.evaluate((w) => {
        window.fog.g.weather = w;
      }, weather);
      await page.waitForTimeout(1200);
      console.log(
        quality,
        weather,
        await page.evaluate(async () => {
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
            meanDraws: draws.reduce((a, b) => a + b, 0) / draws.length,
            meanTriangles:
              triangles.reduce((a, b) => a + b, 0) / triangles.length,
            jsMB: performance.memory?.usedJSHeapSize / 1048576,
            mean,
            fps: 1000 / mean,
            p95: times.sort((a, b) => a - b)[284],
            meshes: scene.meshes.length,
            visible: scene.getActiveMeshes().length,
            textures: scene.textures.length,
            materials: scene.materials.length,
            width: engine.getRenderWidth(),
            height: engine.getRenderHeight(),
            chunks: g.loaded,
          };
        }),
      );
    }
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
