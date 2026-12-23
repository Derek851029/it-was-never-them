import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  channel: "chrome",
  args: process.argv.includes("--webgl")
    ? ["--disable-webgpu"]
    : ["--enable-unsafe-webgpu"],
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
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.goto("http://127.0.0.1:5173/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.waitForTimeout(2500);
  for (const weather of ["晴", "雨"]) {
    await page.evaluate((w) => {
      window.fog.g.weather = w;
    }, weather);
    await page.waitForTimeout(1200);
    console.log(
      weather,
      await page.evaluate(async () => {
        const { engine, scene, g } = window.fog,
          times = [];
        for (let i = 0; i < 300; i++) {
          const t = performance.now();
          await new Promise(requestAnimationFrame);
          times.push(performance.now() - t);
        }
        const mean = times.reduce((sum, v) => sum + v, 0) / times.length;
        return {
          api: engine.name,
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
} finally {
  await browser.close();
}
