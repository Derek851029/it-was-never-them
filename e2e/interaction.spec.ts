import { expect, test, type Page } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const tap = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).tap();
test.beforeEach(async ({ page }) => {
  await page.goto("/?seed=4");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".stick").waitFor({ timeout: 60000 });
});

test("buy water, choose the recipient and give a thirsty dog a single drink", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel(g.blocks[8]);
    g.p.hunger = 52;
    refresh();
  });
  await tap(page, "購物");
  const water = page.locator(".supplies button").filter({ hasText: "飲用水" });
  await tap(page, "增加數量");
  await tap(page, "增加數量");
  await water.tap();
  await expect(page.locator(".balance")).toContainText("396");
  await tap(page, "關閉");
  await tap(page, "離開");
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    const a = g.pets[0];
    Object.assign(g.p, { x: a.x, z: a.z - 2, yaw: 0, pitch: 0.54 });
    a.thirst = 81;
    a.hunger = 85;
    refresh();
  });
  await tap(page, "觀察");
  await expect(page.locator(".tip")).toContainText("口渴", { timeout: 9000 });
  await page.locator(".quick").tap();
  await tap(page, "動物");
  await water.tap();
  await expect(water).toContainText("已選");
  await expect(water).toContainText("× 3");
  await page.screenshot({ path: "test-results/select-water.jpg" });
  await tap(page, "關閉");
  await expect(page.locator(".quick")).toContainText("飲用水 × 3");
  await tap(page, "給水");
  await expect(page.locator(".tip")).toContainText("喝水");
  await expect(page.locator(".quick")).toContainText("飲用水 × 2");
  expect(
    await page.evaluate(() => {
      const g = window.fog.g;
      return [g.pets[0].goal, g.pets[0].thirst, g.pets[0].meals, g.fed.size];
    }),
  ).toEqual(["Drink", 0, 0, 0]);
  await page.waitForFunction(
    () => window.fog.g.pets[0].until - window.fog.g.time < 1.25,
  );
  await page.screenshot({ path: "test-results/give-water.jpg" });
  await page.locator(".quick").tap();
  const hunger = await page.evaluate(() => window.fog.g.p.hunger);
  await tap(page, "自己喝");
  await expect(water).toContainText("× 1");
  expect(await page.evaluate(() => window.fog.g.p.hunger)).toBeCloseTo(
    hunger - 14,
  );
  await tap(page, "關閉");
  await tap(page, "暫停");
  await tap(page, "手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await expect(page.locator(".quick")).toContainText("飲用水 × 1", {
    timeout: 60000,
  });
  await expect(page.getByRole("button", { name: "給水" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the NPC's actual lines appear in the journey and notebook after reload", async ({
  page,
}) => {
  const place = await page.evaluate(() => {
    const { g, refresh } = window.fog;
    const n = g.people.find((n) => n.id % 4 === 3)!,
      b = g.blocks[n.id];
    Object.assign(g.p, { x: n.streetX, z: b.door.z - b.dir * 3.35 });
    refresh();
    return b.name;
  });
  await tap(page, "交談");
  const first = await page.evaluate(() => window.fog.g.message);
  expect(first).toContain(" · ");
  await page.evaluate(() => {
    const { g, refresh } = window.fog,
      n = g.people.find((n) => n.id % 4 === 3)!;
    g.weather = "雨";
    g.travel(g.blocks[n.id]);
    g.time = n.talkingUntil;
    g.p.z = 2;
    refresh();
  });
  await tap(page, "交談");
  const second = await page.evaluate(() => window.fog.g.message);
  expect(second).toContain(place);
  await page.locator(".mission").tap();
  await page.locator("summary").filter({ hasText: "交談紀錄" }).tap();
  const lines = page.locator(".conversation p");
  await expect(lines).toHaveText([second, first]);
  await tap(page, "關閉");
  await tap(page, "暫停");
  await expect(page.getByRole("status")).toContainText("存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await tap(page, "暫停");
  await tap(page, "觀察筆記");
  await tap(page, "交談");
  await expect(lines).toHaveText([second, first]);
  await expect(page.locator(".conversation small").last()).toContainText(
    place + " 門外",
  );
  await page.screenshot({ path: "test-results/conversations.jpg" });
  await tap(page, "重新開始");
  await tap(page, "暫停");
  await tap(page, "觀察筆記");
  await tap(page, "交談");
  await expect(page.locator("article")).toContainText("還沒有交談紀錄");
});

test("all map labels are visible addresses, including unvisited homes, in both orientations", async ({
  page,
}) => {
  const names = await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel(g.blocks[8]);
    refresh();
    return g.blocks.map((b) => b.name);
  });
  await tap(page, "地圖");
  await expect(page.locator("article")).not.toContainText(
    /[東西北]|南(?!港里)/,
  );
  const cells = page.locator(".map > div");
  await expect(cells).toHaveCount(32);
  await expect(cells).toContainText(names);
  await expect(page.locator(".map .visited")).toContainText("青田里超市");
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
    { width: 568, height: 320 },
    { width: 812, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    // WebKit rounds intersection heights to whole pixels. Compare the exact
    // rectangles so even a fractional overflow of the scroll area fails.
    const chart = (await page.locator(".chart").boundingBox())!;
    expect(await page.locator(".map").boundingBox()).toEqual(chart);
    expect(chart.x).toBeGreaterThanOrEqual(0);
    expect(chart.y).toBeGreaterThanOrEqual(0);
    expect(chart.x + chart.width).toBeLessThanOrEqual(viewport.width);
    expect(chart.y + chart.height).toBeLessThanOrEqual(viewport.height);
    await page.screenshot({
      path: "test-results/map-labels-" + viewport.width + ".jpg",
    });
    const overflows = await cells.evaluateAll((cells) =>
      cells
        .filter((cell) => {
          const box = cell.getBoundingClientRect();
          return [...cell.querySelectorAll("span")].some((label) => {
            const rect = label.getBoundingClientRect();
            return (
              rect.left < box.left ||
              rect.top < box.top ||
              rect.right > box.right ||
              rect.bottom > box.bottom
            );
          });
        })
        .map((cell) => cell.textContent),
    );
    expect(overflows).toEqual([]);
  }
  await tap(page, "放大");
  await tap(page, "我的位置");
  await expect(page.locator(".map b")).toBeInViewport();
  await expect(cells).toContainText(names);
});
