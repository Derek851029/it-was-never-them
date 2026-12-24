import { test, expect } from "@playwright/test";
for (const webgl of [false, true])
  test(
    "first walk, quantities, plan and camera " + (webgl ? "WebGL2" : "WebGPU"),
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (
          m.type() === "error" ||
          /GPUValidationError|INVALID_OPERATION/.test(m.text())
        )
          errors.push(m.text());
      });
      if (webgl)
        await page.addInitScript(() =>
          Object.defineProperty(navigator, "gpu", { value: undefined }),
        );
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const key = (s: string) => page.keyboard.press(s);
      await page.goto("/?seed=77");
      await page.locator("nav button").first().click();
      await expect(page.locator(".tip")).toContainText("走向超市", {
        timeout: 60000,
      });
      await page.keyboard.down("w");
      await expect(page.locator(".tip")).toContainText("E 青田里超市");
      await page.keyboard.up("w");
      await key("e");
      await expect(page.locator(".tip")).toContainText("先買一份");
      await key("e");
      await button("動物").click();
      await button("增加數量").click();
      await page.getByRole("button", { name: /狗飼料/ }).click();
      await expect(page.locator(".balance")).toContainText("396");
      await key("Escape");
      await key("q");
      await key("m");
      await expect(page.locator(".map .visited")).toContainText("超市");
      await button("放大").click();
      await expect(page.locator(".tabs")).toContainText("150%");
      await expect
        .poll(() =>
          page.locator(".chart").evaluate((e) => e.scrollWidth / e.clientWidth),
        )
        .toBeCloseTo(1.5, 1);
      await key("m");
      await key("p");
      await page.waitForFunction(() => window.fog.g.photos.length === 1);
      await key("j");
      await button("照片").click();
      const colors = await page
        .locator(".film img")
        .evaluate(async (img: HTMLImageElement) => {
          await img.decode();
          const c = document.createElement("canvas");
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0, 96, 60);
          return new Set(ctx.getImageData(0, 0, 96, 60).data).size;
        });
      expect(colors).toBeGreaterThan(64);
      await page.screenshot({
        path: "test-results/film" + Number(webgl) + ".jpg",
      });
      await button("重新開始").click();
      await page.locator(".hud").waitFor({ timeout: 60000 });
      expect(await page.evaluate(() => window.fog.g.photos)).toEqual([]);
      expect(errors).toEqual([]);
    },
  );
