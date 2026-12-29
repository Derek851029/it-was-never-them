import { test, expect } from "@playwright/test";

for (const viewport of [
  { width: 812, height: 375 },
  { width: 390, height: 844 },
]) {
  test.describe("phone " + viewport.width, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test("an approaching second pet cannot move leave onto the observation target", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto("/?seed=77");
      await page.getByText("原版短篇").tap();
      await page.locator(".hud").waitFor();
      await page.evaluate(() => {
        const { g, refresh } = window.fog;
        g.fed.add(0);
        g.travel(g.blocks[g.pets[1].room]);
        g.p.x = -1;
        Object.assign(g.pets[2], { x: 1, z: 0, until: g.time + 15 });
        refresh();
      });
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await expect(button("餵食")).toBeVisible();
      await expect(button("切換")).toHaveCount(0);
      const centres = async () =>
        Promise.all(
          ["觀察", "離開", "餵食", "交談"].map(async (name) => {
            const box = await button(name).boundingBox();
            expect(box).not.toBeNull();
            return [box!.x + box!.width / 2, box!.y + box!.height / 2];
          }),
        );
      const before = await centres();
      await page.evaluate(() => {
        const { g, refresh } = window.fog;
        Object.assign(g.pets[2], { x: 0.6, z: -1.6 });
        refresh();
      });
      await expect(button("切換")).toBeVisible();
      const after = await centres();
      await page.touchscreen.tap(before[0][0], before[0][1]);
      expect(
        await page.evaluate(() => [window.fog.g.local, window.fog.g.focus]),
      ).toEqual([5, 1]);
      expect(after).toEqual(before);
      await page.screenshot({
        path: "test-results/two-pets-" + viewport.width + ".jpg",
      });
      expect(errors).toEqual([]);
    });
    test("a nearby pet cannot move pulse between the two shots", async ({
      page,
    }) => {
      await page.goto("/?seed=77");
      await page.getByText("原版短篇").tap();
      await page.locator(".hud").waitFor();
      await page.evaluate(() => {
        const { g, refresh } = window.fog;
        g.travel(g.blocks[g.pets[1].room]);
        Object.assign(g.pets[1], {
          stage: "Transformed",
          x: 0.5,
          z: 1.35,
          yaw: 0,
          leaveAt: 1,
          destination: { x: 0.5, z: 1.35 },
        });
        Object.assign(g.pets[2], { x: 1, z: 0, until: g.time + 15 });
        g.pack.bag[11] = 2;
        refresh();
      });
      const pulse = page.getByRole("button", { name: "脈衝", exact: true });
      const box = (await pulse.boundingBox())!;
      const tap = () =>
        page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await tap();
      await expect(page.locator(".tip")).toContainText("擊暈 2.4 秒");
      await page.evaluate(() => {
        const { g, refresh } = window.fog;
        Object.assign(g.pets[2], { x: 1, z: -1.6 });
        refresh();
      });
      await expect(
        page.getByRole("button", { name: "餵食", exact: true }),
      ).toBeVisible();
      await page.waitForFunction(
        () => window.fog.g.time >= window.fog.g.story.cool,
      );
      const after = await pulse.boundingBox();
      await tap();
      expect(
        await page.evaluate(() => [
          window.fog.g.story.kills,
          window.fog.g.pack.bag[11],
        ]),
      ).toEqual([1, 0]);
      expect(after).toEqual(box);
    });
  });
}
