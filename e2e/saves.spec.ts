import { test, expect } from "@playwright/test";
test("purchase, pause, reload, export, transfer and backup", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const key = (s: string) => page.keyboard.press(s);
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.keyboard.down("w");
  await expect(page.locator(".tip")).toContainText("青田里超市");
  await page.keyboard.up("w");
  await key("e");
  await key("e");
  const stock = await page.evaluate(() => window.fog.g.shops[8][0]);
  expect(stock).toBe(10);
  await page.getByRole("button", { name: /狗飼料/ }).click();
  expect(await page.evaluate(() => window.fog.g.shops[8][0])).toBe(stock - 1);
  await key("Escape");
  await key("Escape");
  await click("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  const download = page.waitForEvent("download");
  await click("匯出旅程");
  const file = info.outputPath("fog.json");
  await (await download).saveAs(file);
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  expect(
    await page.evaluate(() => {
      const g = window.fog.g;
      return [g.seed, g.local, g.pack.cash, g.pack.bag[0], g.shops[8][0]];
    }),
  ).toEqual([77, 8, 408, 1, stock - 1]);
  await key("Escape");
  await click("返回主選單");
  await click("存檔管理");
  const rows = page.locator(".save-row");
  await expect(rows).toHaveCount(3);
  await rows.nth(1).locator("input").setInputFiles(file);
  await expect(rows.nth(1)).toContainText("繼續");
  await page.screenshot({ path: "test-results/slots.jpg" });
  await page.evaluate(() => localStorage.setItem("fog.trip.1", "{"));
  await page.reload();
  await click("存檔管理");
  await expect(rows.first()).toContainText("損毀");
  await rows.first().getByText("復原備份").click();
  await expect(rows.first()).toContainText("繼續");
  await rows.first().getByText("新旅程").click();
  await page.getByRole("dialog").getByText("取消").click();
  await expect(rows.first()).toContainText("繼續");
  await rows.first().getByText("刪除").click();
  await rows.first().getByText("取消").click();
  await expect(rows.first()).toContainText("繼續");
  await rows.first().getByText("刪除").click();
  await rows.first().getByText("確認刪除").click();
  await expect(rows.first()).toContainText("尚無");
  await expect(rows.nth(1)).toContainText("繼續");
  await page.reload();
  await expect(page.getByRole("button", { name: /繼續遊戲/ })).toContainText(
    "欄位 2",
  );
  await click("存檔管理");
  await expect(rows.first()).toContainText("尚無");
  await expect(rows.nth(1)).toContainText("繼續");
  expect(errors).toEqual([]);
});
test("death cannot overwrite last safe progress", async ({ page }) => {
  await page.goto("/?seed=17");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.evaluate(() => {
    window.fog.g.p.hp = 17;
    window.fog.g.p.hunger = 76;
  });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.p.hunger = 100;
    g.p.hp = 0.001;
    g.step(1 / 60);
    refresh();
  });
  await expect(page.getByText("回到安全檢查點")).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("fog.trip.1")!).state.p.hunger,
    ),
  ).toBeGreaterThanOrEqual(76);
  await expect(page.locator(".last-bite")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("fog.trip.1")!).state.p.hp,
    ),
  ).toBe(17);
  await page.getByText("回到安全檢查點").click();
  await page.locator(".hud").waitFor();
  expect(await page.evaluate(() => window.fog.g.p.hp)).toBe(100);
  expect(await page.evaluate(() => Math.floor(window.fog.g.p.hunger))).toBe(0);
});

test("a second tab cannot overwrite an updated slot", async ({
  page,
  context,
}) => {
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("Escape");
  const other = await context.newPage();
  await other.goto("/");
  await other.getByText("繼續遊戲").click();
  await other.locator(".hud").waitFor();
  await other.keyboard.press("f");
  await other.keyboard.press("Escape");
  await expect(page.getByRole("status")).toContainText("另一分頁");
  await page.getByText("手動存檔", { exact: true }).click();
  await expect(page.getByRole("status")).toContainText("停止寫入");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("fog.trip.1")!).state.p.lamp,
    ),
  ).toBe(true);
});

test("reload preserves staged infection, individual identity, base and stock", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.getByText("原版短篇").click();
  await page.locator(".hud").waitFor();
  await page.evaluate(() => {
    const g = window.fog.g;
    g.pack.bag[0] = 5;
    g.key("r");
    g.key("g");
    const m = g.pets[1];
    g.travel(g.blocks[m.room]);
    g.p.x = -1;
    for (const k of ["r", "f", "r", "g", "q"]) g.key(k);
    g.travel(g.blocks[0]);
    g.story.level = 1;
    g.pets[0].command = "wait";
    g.story.command(g, g.pets[0], "home");
    for (let i = 0; i < 60 * 60; i++) {
      g.step(1 / 60);
      if (g.pets[0].command === "home" && g.pets[2].stage === "Incubating")
        break;
    }
    g.story.storage[10] = 4;
    g.key("escape");
    window.fog.refresh();
  });
  const state = () =>
    page.evaluate(() => {
      const g = window.fog.g;
      return {
        seed: g.seed,
        pets: g.pets.map((a) => [
          a.name,
          a.id,
          a.breed,
          a.level,
          a.source,
          a.next,
          a.stage,
          a.command,
          a.room,
        ]),
        local: g.local,
        events: g.events,
        level: g.story.level,
        metal: g.story.storage[10],
        shops: g.shops,
        stock: g.pack.bag,
      };
    });
  const before = await state();
  expect(before.pets[0]).toContain("home");
  expect(before.pets[2]).toContain("Incubating");
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  expect(await state()).toEqual(before);
});
