import { test, expect } from "@playwright/test";
for (const mobile of [false, true])
  test.describe(mobile ? "touch" : "keyboard", () => {
    test.use(
      mobile
        ? {
            viewport: { width: 812, height: 375 },
            isMobile: true,
            hasTouch: true,
          }
        : {},
    );
    test("rescue, shelter and signal", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const click = (name: string) => {
        const button = page.getByRole("button", { name, exact: true });
        return mobile ? button.tap() : button.click();
      };
      async function key(k: string) {
        if (!mobile) return page.keyboard.press(k);
        if (k === "k") {
          if (await page.locator("article").isVisible()) return click("關閉");
          await click("暫停");
          return click("夥伴");
        }
        if (k === "Escape") return click("關閉");
        if (k === "e")
          return page
            .locator(".actions button")
            .filter({ hasText: /進門|拜訪|購物|訊號|管理/ })
            .tap();
        if (k === "r")
          return page
            .locator(".actions button")
            .filter({ hasText: /觀察|採樣/ })
            .tap();
        const control: Record<string, string> = {
          f: "手電筒",
          t: "邀請",
          q: "離開",
          x: "脈衝",
          l: "搜集",
          g: "餵食",
        };
        return click(control[k]);
      }
      const visit = async (k: string) => {
        if (
          mobile &&
          (await page
            .getByRole("button", { name: "離開", exact: true })
            .isVisible())
        )
          await click("離開");
        await page.evaluate((kind) => {
          const g = window.fog.g;
          g.travel();
          const b =
            kind === "現場"
              ? g.blocks[g.pets[1].room]
              : g.blocks.find((b) => b.kind === kind)!;
          Object.assign(g.p, b.door);
          window.fog.refresh();
        }, k);
        await key("e");
      };
      await page.goto("/?seed=77");
      if (mobile) await page.getByText("原版短篇").tap();
      else await page.getByText("原版短篇").click();
      await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
      await visit("超市");
      await key("e");
      for (let i = 0; i < 4; i++) {
        const food = page
          .locator("article")
          .getByRole("button", { name: /狗飼料/ });
        if (mobile) await food.tap();
        else await food.click();
      }
      await key("Escape");
      await key("q");
      await page.evaluate(() => {
        const g = window.fog.g;
        Object.assign(g.p, { x: g.pets[0].x, z: g.pets[0].z - 1 });
      });
      await key("r");
      for (let i = 0; i < 3; i++) {
        await key("g");
        await page.evaluate(() => {
          for (let i = 0; i < 138; i++) window.fog.g.step(1 / 60);
        });
      }
      await key("t");
      await key("k");
      await click("等待");
      await key("k");
      await visit("現場");
      await page.evaluate(() => {
        window.fog.g.p.x = -1;
        window.fog.refresh();
      });
      await key("r");
      await key("r");
      await key("f");
      await key("r");
      await key("f");
      expect(
        await page.evaluate(() => {
          const { g } = window.fog;
          return [g.local === g.pets[1].room, g.target?.id, g.pets[1].oddSeen];
        }),
      ).toEqual([true, 1, true]);
      await key("g");
      expect(await page.evaluate(() => window.fog.g.pets[1].stage)).toBe(
        "Changing",
      );
      await key("q");
      await visit("住所");
      await key("e");
      await click("建立安全據點");
      await key("Escape");
      await key("k");
      await click("返回據點");
      await key("k");
      expect(await page.evaluate(() => window.fog.g.pets[0].command)).toBe(
        "returning",
      );
      await page.evaluate(() => {
        for (let i = 0; i < 540; i++) window.fog.g.step(1 / 60);
      });
      expect(await page.evaluate(() => window.fog.g.pets[0].room)).toBe(0);
      await visit("五金行");
      await key("l");
      await visit("住所");
      await key("e");
      await click("升級接收器");
      await click("製作共振彈");
      await page.screenshot({
        path: mobile ? "test-results/mobile-home.jpg" : "test-results/home.jpg",
      });
      await key("Escape");
      for (const k of ["公園", "廢屋", "工廠"]) {
        await visit(k);
        await key("r");
      }
      await page.evaluate(() => {
        for (let i = 0; i < 300; i++) window.fog.g.step(1 / 60);
      });
      await visit("現場");
      await key("x");
      expect(
        await page.evaluate(() => [
          window.fog.g.pets[1].hp,
          window.fog.g.pack.bag[11],
        ]),
      ).toEqual([45, 1]);
      await page.evaluate(() => {
        for (let i = 0; i < 45; i++) window.fog.g.step(1 / 60);
      });
      await key("x");
      expect(
        await page.evaluate(() => [
          window.fog.g.story.kills,
          window.fog.g.pack.bag[11],
        ]),
      ).toEqual([1, 0]);
      await visit("倉庫");
      await key("e");
      await expect(page.locator("h2")).toHaveText("發射機");
      const evidence = await page.locator("article").innerText();
      await click(evidence.includes("日出") ? "清晨" : "深夜");
      await click(evidence.includes("頂樓") ? "屋頂" : "地下");
      await click(evidence.includes("紅色") ? "白線" : "紅線");
      await click("切斷訊號");
      await expect(page.locator("h2")).toHaveText("天亮以前");
      await expect(page.locator("article")).toContainText(
        /安置 1\s+擊退 1\s+回音 3 \/ 3/,
      );
      await expect(page.locator("article")).toContainText("最後一道脈衝");
      await page.screenshot({
        path: mobile
          ? "test-results/mobile-ending.jpg"
          : "test-results/ending.jpg",
      });
      expect(errors).toEqual([]);
    });
  });
