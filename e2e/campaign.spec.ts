import { expect, test } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("new story gates the first clue, touch investigation survives a reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  const result = await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.pack.buy(g.shops[8], 0, 5);
    g.key("r");
    g.key("g");
    g.travel(g.blocks[g.pets[1].room]);
    g.p.x = -1;
    for (const key of ["r", "f", "r", "g"]) g.key(key);
    const state = [
      g.trip.chapter,
      g.pets[1].stage,
      g.fed.size,
      g.discovered.size,
      g.pack.bag[0],
    ];
    g.travel(g.blocks[8]);
    refresh();
    return state;
  });
  expect(result).toEqual([1, "Healthy", 1, 0, 4]);
  const tap = async (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await tap("調查");
  await page.locator(".mission").tap();
  await expect(page.locator("article")).toContainText("林蔭路");
  await tap("關閉");
  await tap("暫停");
  await tap("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await page.locator(".hud").waitFor();
  await expect(
    page.getByRole("button", { name: "調查", exact: true }),
  ).toHaveCount(0);
  await page.locator(".mission").tap();
  await expect(page.locator("article")).toContainText("平靜的日常");
  await expect(page.locator("article")).toContainText("林蔭路");
  expect(errors).toEqual([]);
});
test("touch sends a companion to search, then post-load guard and care are usable", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel(g.blocks[8]);
    Object.assign(g.pets[0], {
      room: 8,
      x: 0,
      z: -3,
      trust: 65,
      command: "follow",
      hp: 70,
    });
    g.pack.add(8);
    refresh();
  });
  await tap("暫停");
  await tap("夥伴");
  await tap("搜尋");
  await tap("關閉");
  await page.waitForFunction(() => window.fog.g.trails.includes(8));
  await page.waitForFunction(() => window.fog.g.pets[0].z < -1.6);
  await tap("暫停");
  await tap("手動存檔");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await page.locator(".hud").waitFor();
  await tap("暫停");
  await tap("夥伴");
  await tap("警戒");
  await tap("包紮");
  await expect(page.locator("article")).toContainText("警戒中");
  expect(
    await page.evaluate(() => {
      const g = window.fog.g;
      return [g.pets[0].hp, g.pack.bag[8], g.trails];
    }),
  ).toEqual([100, 0, [8]]);
  await page.screenshot({ path: "test-results/guard.jpg" });
});
test("built stations remain usable in the live room after a browser restart", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.story.level = 2;
    g.pack.add(9);
    g.pack.add(7, 2);
    g.pack.add(10, 3);
    g.travel(g.blocks[0]);
    refresh();
  });
  await tap("管理");
  await page.getByText(/據點設施/).tap();
  for (const name of ["工作台", "軟墊床位", "防風閘", "蓄電照明", "雙向電台"])
    await tap("建造 " + name);
  await tap("領取今日補給");
  await tap("關閉");
  await tap("暫停");
  await tap("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await page.locator(".hud").waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/settlement.jpg" });
  await tap("管理");
  await expect(page.locator("article")).toContainText("第 3 階");
  await expect(
    page.getByRole("button", { name: "領取今日補給" }),
  ).toBeDisabled();
  expect(await page.evaluate(() => window.fog.g.story.storage[6])).toBe(1);
  expect(errors).toEqual([]);
});
test("portrait map separates known case addresses and district coverage without spoiling other homes", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  await page.getByRole("button", { name: "地圖" }).tap();
  await expect(page.locator(".map [data-pin]")).toHaveCount(3);
  await page.getByText("主線地點 · 切換").tap();
  await expect(page.locator(".map [data-pin]")).toHaveCount(3);
  await expect(
    page.locator(".map [data-pin]").filter({ hasText: "寵物店" }),
  ).toHaveCount(1);
  await expect(page.locator(".districts span")).toHaveCount(4);
  await page.screenshot({ path: "test-results/footprints.jpg" });
  await page.getByRole("button", { name: "關閉", exact: true }).tap();
  await page.locator(".mission").tap();
  await page.locator("summary").filter({ hasText: "街坊委託" }).tap();
  await expect(page.locator("article")).toContainText("躲在樹下的孩子");
  await page.screenshot({ path: "test-results/cases.jpg" });
});
