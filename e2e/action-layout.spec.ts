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
  });
}
