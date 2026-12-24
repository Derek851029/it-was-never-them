import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 412, height: 915 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2.75,
});
test("low power keeps the canvas bounded and context loss rebuilds the same game", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto("/?seed=77");
  await page.getByText("遊戲設定").tap();
  await page.getByLabel("畫質").selectOption("-1");
  await page.getByText("返回", { exact: true }).tap();
  await page.locator("nav button").first().tap();
  await page.locator(".hud").waitFor();
  await expect
    .poll(() =>
      page.locator("canvas").evaluate((c: HTMLCanvasElement) => c.width),
    )
    .toBeLessThanOrEqual(412);
  const original = await page.evaluateHandle(() => window.fog.g);
  await page.evaluate(() => {
    const gl = document.querySelector("canvas")!.getContext("webgl2")!;
    gl.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await page.getByText("重建畫面").tap();
  await page.locator(".hud").waitFor();
  expect(await original.evaluate((g) => g === window.fog.g)).toBe(true);
  await page.setViewportSize({ width: 915, height: 412 });
  await page.getByText("蹲下").tap();
  await expect.poll(() => page.evaluate(() => window.fog.g.p.low)).toBe(true);
  const result = await page.evaluate(() => Reflect.get(window.fog, "assets")());
  expect(result.peak).toBeLessThanOrEqual(2);
  expect(result.peak).toBeGreaterThan(0);
  await page.screenshot({ path: "test-results/recovered.jpg" });
  expect(errors).toEqual([]);
});
