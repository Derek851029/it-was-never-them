import { test, expect } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("phone clock, stock errors, sellout, save, next delivery and evacuation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  const clock = page.getByLabel("遊戲時間");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(clock).toBeVisible({ timeout: 60000 });
  await expect(clock).toContainText(/第 1 天\s*14:\d\d/);
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.config.hints = 0;
    g.time = 230;
    g.shops[8][0] = 1;
    Object.assign(g.p, g.blocks[8].door);
    refresh();
  });
  await button("進門").tap();
  await expect(clock).toContainText("17:");
  await button("購物").tap();
  await expect(page.locator(".delivery")).toContainText("下次補貨 18:00");
  const food = page.locator(".supplies button").filter({ hasText: "狗飼料" });
  await button("增加數量").tap();
  await food.tap();
  await expect(page.locator(".receipt")).toHaveText(
    "庫存不足，狗飼料只剩 1 份",
  );
  await expect(page.locator(".balance")).toContainText("420");
  await button("減少數量").tap();
  await food.tap();
  await expect(food).toBeDisabled();
  await expect(food).toContainText("售罄");
  await expect(page.locator(".balance")).toContainText("408");
  await page.screenshot({ path: "test-results/sold-out.jpg" });
  await button("關閉").tap();
  await button("暫停").tap();
  await button("手動存檔").tap();
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await button("購物").tap();
  await expect(food).toBeDisabled();
  await expect(page.locator(".delivery")).toContainText("18:00");
  await button("關閉").tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    while (g.time < 240) g.step(1 / 60);
    refresh();
  });
  await expect(clock).toContainText("18:");
  await expect(page.locator(".store-timer")).toContainText("06:00");
  await button("購物").tap();
  await expect(food).toBeEnabled();
  await expect(food).toContainText(/× [45]/);
  await button("關閉").tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.discovered.add(1);
    g.evacuated = true;
    refresh();
  });
  await expect(button("購物")).toHaveCount(0);
  await button("搜集").tap();
  await expect(page.locator(".store-timer")).toContainText("秒可搜集");
  await page.screenshot({ path: "test-results/shop-evacuated.jpg" });
  expect(errors).toEqual([]);
});

test("waiting in a shop clears a pursuer from the exit until it sees the player", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.getByText("原版短篇").tap();
  await page.locator(".hud").waitFor();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    const door = g.blocks[8].door;
    Object.assign(g.p, door);
    Object.assign(g.pets[3], {
      stage: "Transformed",
      room: -1,
      x: door.x,
      z: door.z - 1.2,
      anchor: { ...door },
      yaw: 0,
    });
    g.trip.book.receiver = 2;
    refresh();
  });
  await tap("進門");
  await expect(page.locator(".clock")).toContainText("門外");
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    for (let step = 0; step < 600; step++) g.step(1 / 60);
    refresh();
  });
  await expect(page.locator(".clock")).not.toContainText("門外");
  await tap("離開");
  await expect(page.locator(".attack")).toHaveCount(0);
  const result = await page.evaluate(() => {
    const { g } = window.fog;
    const a = g.pets[3];
    const result = {
      hp: g.p.hp,
      goal: a.goal,
      d: Math.hypot(a.x - g.p.x, a.z - g.p.z),
    };
    a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
    return result;
  });
  expect(result.hp).toBe(100);
  expect(result.goal).toBe("撤退");
  expect(result.d).toBeGreaterThan(8);
  await expect
    .poll(() => page.evaluate(() => window.fog.g.pets[3].goal))
    .toBe("追獵");
});
