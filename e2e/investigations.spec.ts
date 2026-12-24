import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("touch retains incomplete investigation, counts reading separately and signs the last signal once", async ({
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
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.trip.book.chapter = 5;
    g.trip.record(g, "chapter5", "最後的選擇");
    refresh();
  });
  const tap = async (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  const sheet = page.locator(".lantern button");
  await page.locator(".mission").tap();
  await expect(sheet).toHaveCount(64);
  const now = await page.evaluate(() => window.fog.g.time);
  await sheet.nth(1).tap();
  await tap("核對紀錄");
  await expect(page.locator(".file-echo")).toContainText("沒有回應");
  await page.waitForFunction(() => window.fog.g.trip.book.reading[5] > 0.5);
  expect(await page.evaluate(() => window.fog.g.time)).toBe(now);
  await tap("關閉");
  await tap("暫停");
  await tap("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await page.locator(".hud").waitFor();
  await page.locator(".mission").tap();
  await expect(sheet.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lantern button[aria-pressed=true]")).toHaveCount(
    1,
  );
  const pattern =
    "0100001011100111111111111011110101111110011001100011110000011000";
  for (let i = 2; i < 64; i++) if (pattern[i] === "1") await sheet.nth(i).tap();
  await page.locator(".lantern").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/lantern.jpg" });
  expect(
    await page
      .locator("article")
      .evaluate((a) => a.scrollWidth <= a.clientWidth),
  ).toBe(true);
  await tap("核對紀錄");
  await page.getByText("標出避難梯", { exact: true }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator("article")).toContainText("三名守夜人");
  expect(
    await page.evaluate(
      () =>
        window.fog.g.trip.book.log.filter((e) => e.id.startsWith("plan-5"))
          .length,
    ),
  ).toBe(1);
  expect(errors).toEqual([]);
});
