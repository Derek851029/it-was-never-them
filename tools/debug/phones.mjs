import { chromium, webkit, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("test-results", { recursive: true });
for (const [platform, engine, device] of [
  ["ios", webkit, "iPhone 13"],
  ["android", chromium, "Pixel 7"],
]) {
  const browser = await engine.launch(
    platform === "android" ? { channel: "chrome" } : {},
  );
  try {
    const errors = [];
    const p = await browser.newPage({ ...devices[device] });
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
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).tap({ timeout: 8000 });
    const start = Date.now();
    await p.goto(
      (process.env.GAME_URL ?? "http://127.0.0.1:5185") + "/?seed=77",
    );
    await p.locator("nav button").first().tap();
    await p.locator(".hud").waitFor();
    const load = Date.now() - start;
    const { width, height } = p.viewportSize();
    const pos = await p.locator(".stick").boundingBox();
    await p.touchscreen.tap(pos.x + pos.width / 2, pos.y + 4);
    await tap("蹲下");
    await p.waitForFunction(() => window.fog.g.p.low);
    await tap("站起");
    await tap("拍照");
    await p.waitForFunction(() => window.fog.g.photos.length > 0);
    await p.screenshot({ path: "test-results/" + platform + "-portrait.jpg" });
    await p.setViewportSize({ width: height, height: width });
    await tap("暫停");
    await tap("手動存檔");
    assert.match(await p.getByRole("status").innerText(), /手動存檔完成/);
    await p.reload();
    await p.getByText("繼續遊戲").tap();
    await p.locator(".hud").waitFor();
    assert.equal(await p.evaluate(() => window.fog.g.photos.length), 1);
    await p.waitForTimeout(1000);
    const data = await p.evaluate(async () => {
      const { g, engine, scene, assets } = window.fog;
      const gaps = [];
      let draws = 0,
        faces = 0;
      for (let i = 0; i < 180; i++) {
        const before = performance.now();
        await new Promise(requestAnimationFrame);
        gaps.push(performance.now() - before);
        draws += engine._drawCalls.current;
        faces += scene.getActiveIndices() / 3;
      }
      return {
        backend: engine.name,
        quality: g.detail,
        fps: 180000 / gaps.reduce((a, b) => a + b),
        p95: gaps.sort((a, b) => a - b)[170],
        draws: draws / 180,
        triangles: faces / 180,
        meshes: scene.meshes.length,
        textures: scene.textures.length,
        assets: assets(),
        width: engine.getRenderWidth(),
        height: engine.getRenderHeight(),
      };
    });
    assert(data.assets.peak <= 2);
    assert(data.triangles > 0);
    await p.screenshot({ path: "test-results/" + platform + "-landscape.jpg" });
    console.log(
      JSON.stringify({
        platform,
        device,
        desktopEmulation: true,
        portrait: { width, height },
        landscape: p.viewportSize(),
        load,
        ...data,
        errors,
      }),
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
