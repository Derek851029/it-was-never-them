import { test, expect } from "@playwright/test";
import type { Scene } from "@babylonjs/core/scene";
test("WebGL can cross the shadow threshold in both directions during rain", async ({
  page,
}) => {
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /INVALID_OPERATION|sampler type|GPUValidationError/i.test(m.text())
    )
      faults.push(m.text());
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const result = await page.evaluate(async () => {
    const { scene, g } = window.fog as typeof window.fog & { scene: Scene };
    const engine = scene.getEngine();
    const rows = [];
    const gl = engine.getRenderingCanvas()!.getContext("webgl2")!;
    for (const quality of [1, 0.8, 0.55, 1, 0.55, 0.8]) {
      g.config.quality = quality;
      g.weather = quality === 0.55 ? "晴" : "雨";
      for (let i = 0; i < 10; i++) {
        await new Promise<void>((resolve) =>
          scene.onAfterRenderObservable.addOnce(() => resolve()),
        );
        const error = gl.getError();
        if (error !== gl.NO_ERROR)
          throw Error(
            "WebGL error " +
              error +
              " on quality " +
              quality +
              " at frame " +
              i,
          );
      }
      rows.push(engine.getRenderWidth());
    }
    return { api: engine.name, rows };
  });
  expect(result.api).toBe("WebGL");
  expect(result.rows).toHaveLength(6);
  expect(faults).toEqual([]);
});
