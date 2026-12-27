import { test, expect } from "@playwright/test";

test("a legacy field task is credited once, even after spending, and new tasks have distinct titles and places", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const key = (k: string) => page.keyboard.press(k);
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").click();
  await expect(page.locator(".mission strong")).toContainText("第一次餵食", {
    timeout: 60000,
  });
  await page.screenshot({ path: "test-results/task-desktop.jpg" });
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel(g.blocks[8]);
    refresh();
  });
  await key("b");
  await expect(page.locator(".hud .payout")).toHaveText("獎金 +$20");
  await key("v");
  const entry = page.locator(".history-entry").first();
  await expect(entry).toContainText("領取輪值表");
  await expect(entry).toContainText("青田里超市");
  await expect(entry).toContainText("+$20");
  await page.screenshot({ path: "test-results/task-journal.jpg" });
  await key("Escape");
  await key("Escape");
  await page.getByText("返回主選單").click();
  await page.evaluate(() => {
    const file = JSON.parse(localStorage.getItem("fog.trip.1")!);
    delete file.state.book.backPay;
    for (const e of file.state.book.log) {
      delete e.place;
      delete e.reward;
    }
    file.state.pack.cash = 420;
    localStorage.setItem("fog.trip.1", JSON.stringify(file));
  });
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  await key("v");
  await expect(page.locator(".history")).toContainText("舊進度補發 $20");
  await expect(entry.locator(".history-place")).toHaveText("青田里超市");
  await key("v");
  await key("e");
  await page.getByRole("button", { name: /狗飼料/ }).click();
  await expect(page.locator(".balance")).toContainText("428");
  await key("Escape");
  await key("Escape");
  await page.getByText("手動存檔", { exact: true }).click();
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  expect(await page.evaluate(() => window.fog.g.pack.cash)).toBe(428);
  await key("q");
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    Object.assign(g.p, { x: g.pets[0].x, z: g.pets[0].z - 1 });
    refresh();
  });
  await key("r");
  await key("g");
  await expect(page.locator(".mission strong")).toContainText("邀請夥伴");
  expect(await page.evaluate(() => window.fog.g.pack.cash)).toBe(448);
  expect(errors).toEqual([]);
});

test.describe("touch journey", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  test("mission opens the log, a home can be searched before evacuation, and all portrait and landscape controls stay clear", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("/?seed=4");
    await page.getByText("開始新遊戲").tap();
    const mission = page.locator(".mission");
    await expect(mission.locator("strong")).toContainText("第一次餵食", {
      timeout: 60000,
    });
    const address = await page.evaluate(() => {
      const { g, refresh } = window.fog;
      const b = g.blocks.find((b) => b.house && b.id <= 6)!;
      Object.assign(g.p, b.door);
      refresh();
      return b.name;
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(button("搜集")).toHaveCount(0);
    await button("進門").tap();
    await button("搜集").tap();
    await expect(button("搜集")).toHaveCount(0);
    await expect(page.locator(".tip")).toContainText("找到");
    await mission.tap();
    const e = page.locator(".history-entry").first();
    await expect(e).toContainText("住宅搜集");
    await expect(e).toContainText(address);
    await expect(e.locator(".payout")).toHaveCount(0);
    await page.screenshot({ path: "test-results/task-log-phone.jpg" });
    await button("關閉").tap();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [812, 375],
    ]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          page.evaluate(() => {
            const box = (s: string) =>
              document.querySelector(s)!.getBoundingClientRect();
            const mission = box(".mission");
            const detail = document.querySelector(".mission-detail")!;
            const hud = box(".hud");
            const clock = box(".clock");
            return (
              detail.scrollHeight <= detail.clientHeight &&
              detail.scrollWidth <= detail.clientWidth &&
              mission.right <= box(".toolbar").left &&
              mission.bottom <= hud.top &&
              (hud.bottom <= clock.top || hud.right <= clock.left) &&
              box(".mission strong").bottom <= mission.bottom
            );
          }),
        )
        .toBe(true);
      await page.screenshot({ path: "test-results/task-" + width + ".jpg" });
    }
    expect(errors).toEqual([]);
  });
});
