import { expect, test, type Page } from "@playwright/test";
import type { Scene } from "../packages/engine/babylon";

test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});

const lamp = (page: Page) =>
  page.getByRole("button", { name: "手電筒", exact: true });

async function checkLight(page: Page, on: boolean) {
  await expect(lamp(page)).toHaveAttribute("aria-pressed", String(on));
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { g, scene } = window.fog as typeof window.fog & { scene: Scene };
        const torch = scene.getLightByName("torch")!;
        return [g.p.lamp, torch.isEnabled(), torch.intensity > 0];
      }),
    )
    .toEqual([on, on, on]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".stick").waitFor({ timeout: 60000 });
});

test("a second finger switches the flashlight while moving or looking", async ({
  page,
}) => {
  const session = await page.context().newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd",
    ...touchPoints: { id: number; x: number; y: number }[]
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const multiTap = async (
    held: { id: number; x: number; y: number },
    on: boolean,
  ) => {
    const box = (await lamp(page).boundingBox())!;
    await send("touchStart", held, {
      id: 2,
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
    });
    await checkLight(page, on);
    await send("touchEnd");
    await checkLight(page, on);
  };
  const stick = (await page.locator(".stick").boundingBox())!;
  const left = { id: 1, x: stick.x + stick.width / 2, y: stick.y + 24 };
  await send("touchStart", left);
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.noise))
    .toBeGreaterThan(0);
  await multiTap(left, true);
  await expect
    .poll(() => page.evaluate(() => window.fog.g.pack.charge))
    .toBeLessThan(100);
  await page.setViewportSize({ width: 812, height: 375 });
  const yaw = await page.evaluate(() => window.fog.g.p.yaw);
  await send("touchStart", { id: 1, x: 350, y: 150 });
  const look = { id: 1, x: 420, y: 150 };
  await send("touchMove", look);
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.yaw))
    .toBeGreaterThan(yaw);
  await multiTap(look, false);
  await lamp(page).tap();
  await checkLight(page, true);
});

test("empty flashlight explains how to recharge and can be switched back on", async ({
  page,
}) => {
  await page.evaluate(() => {
    window.fog.g.pack.charge = 0;
    window.fog.refresh();
  });
  await lamp(page).tap();
  await checkLight(page, false);
  await expect(page.locator(".tip")).toContainText("五金行");
  await expect(lamp(page)).toHaveText("0%");
  await page.evaluate(() => window.fog.g.pack.add(7));
  await lamp(page).tap();
  await expect(page.locator(".tip")).toContainText("背包");
  await page.locator(".quick").tap();
  const item = (name: RegExp) =>
    page.locator(".supplies").getByRole("button", { name });
  await item(/手電筒/).tap();
  await expect(item(/手電筒/)).toHaveAttribute("aria-pressed", "false");
  await item(/電池/).tap();
  await expect(item(/電池/)).toHaveCount(0);
  await expect(page.locator(".balance")).toContainText("電量 100%");
  await item(/手電筒/).tap();
  await expect(item(/手電筒/)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "關閉", exact: true }).tap();
  await checkLight(page, true);
  await lamp(page).tap();
  await checkLight(page, false);
  await lamp(page).tap();
  await checkLight(page, true);
});
