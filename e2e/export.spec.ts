import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("touch export preserves the slot on share, cancellation and silent download failure", async ({
  page,
}) => {
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap();
  const storage = () =>
    page.evaluate(() => [
      localStorage.getItem("fog.trip.1"),
      localStorage.getItem("fog.trip.1.backup"),
    ]);
  await page.goto("/?seed=77");
  await page.locator("nav button").first().tap();
  await page.getByLabel("暫停", { exact: true }).tap();
  await tap("手動存檔");
  await expect(page.getByRole("status")).toContainText("手動存檔完成");
  const before = await storage();
  await page.evaluate(() => {
    let calls = 0;
    Object.defineProperties(navigator, {
      canShare: {
        value: ({ files }: ShareData) =>
          calls < 3 && files?.[0]?.type === "application/json",
      },
      share: {
        value: async ({ files }: ShareData) => {
          if (++calls === 2) throw new DOMException("cancel", "AbortError");
          if (calls === 3) throw new DOMException("blocked", "NotAllowedError");
          const file = files![0];
          sessionStorage.setItem("shared", await file.text());
          sessionStorage.setItem("filename", file.name);
        },
      },
      clipboard: { value: undefined },
    });
  });
  await tap("匯出旅程");
  await expect(page.getByText(/分享選單已關閉/)).toBeVisible();
  const shared = await page.evaluate(() => sessionStorage.getItem("shared")!);
  expect(await page.evaluate(() => sessionStorage.getItem("filename"))).toMatch(
    /^霧港-1-\d+\.json$/,
  );
  expect(JSON.parse(shared).state).toEqual(JSON.parse(before[0]!).state);
  await tap("匯出旅程");
  await expect(page.getByText(/已取消分享/)).toBeVisible();
  await tap("匯出旅程");
  await expect(page.getByText(/無法自動匯出/)).toBeVisible();
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = function () {
      sessionStorage.setItem("connected", String(this.isConnected));
    };
  });
  await tap("匯出旅程");
  await expect(page.getByText(/已請求下載/)).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("connected"))).toBe(
    "true",
  );
  await tap("複製 JSON");
  const raw = await page.getByLabel("旅程 JSON").inputValue();
  expect(JSON.parse(raw).state).toEqual(JSON.parse(shared).state);
  const downloading = page.waitForEvent("download");
  await page.getByText("手動下載 JSON").tap();
  expect(await readFile(await (await downloading).path(), "utf8")).toBe(raw);
  expect(await storage()).toEqual(before);
  await tap("返回主選單");
  await tap("存檔管理");
  const rows = page.locator(".save-row");
  await rows
    .nth(1)
    .locator("input")
    .setInputFiles({
      name: "saved.json",
      mimeType: "application/json",
      buffer: Buffer.from(shared),
    });
  await rows.nth(1).getByText("匯出", { exact: true }).tap();
  await tap("顯示 JSON");
  expect(
    JSON.parse(await page.getByLabel("旅程 JSON").inputValue()).state,
  ).toEqual(JSON.parse(shared).state);
});
