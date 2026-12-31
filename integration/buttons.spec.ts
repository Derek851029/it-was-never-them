import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
test("phone controls remain reachable while rotating and scrolling through menus", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap({ timeout: 7000 });
  let count = 0;
  const audit = async (screen: string) => {
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      const result = await page.evaluate(async () => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const root =
          document.querySelector("dialog[open],article") ??
          document.querySelector("main")!;
        const controls = [
          ...root.querySelectorAll<HTMLElement>(
            "button:enabled,select:enabled,input[type=range],.import,a[href],summary",
          ),
        ].filter((e) => e.getClientRects().length);
        const misses: string[] = [];
        for (const e of controls) {
          e.scrollIntoView({
            block: "center",
            inline: "center",
            behavior: "instant",
          });
          const r = e.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          );
          if (!e.contains(hit) || r.left < -1 || r.right > innerWidth + 1)
            misses.push(
              (
                e.getAttribute("aria-label") ||
                e.innerText ||
                e.parentElement?.innerText ||
                e.tagName
              ).slice(0, 20) +
                " → " +
                (hit?.className || hit?.tagName) +
                " " +
                [r.x, r.y, r.width, r.height].map(Math.round).join(","),
            );
        }
        root.scrollTop = 0;
        return { count: controls.length, misses };
      });
      expect(result.count).toBeGreaterThan(0);
      expect
        .soft(result.misses, screen + " " + width + "×" + height)
        .toEqual([]);
      count += result.count;
    }
  };
  await page.goto("/?seed=77");
  await expect(page.locator("footer")).toContainText("手動存檔至雲端");
  await audit("主選單");
  await tap("遊戲設定");
  await audit("設定");
  await page.getByRole("button", { name: /步伐晃動/ }).tap();
  await page.getByRole("button", { name: /動態模糊/ }).tap();
  await tap("返回主選單");
  await tap("操作說明");
  await audit("操作");
  await tap("返回");
  await tap("存檔管理");
  await audit("存檔管理");
  await tap("重新讀取雲端");
  await tap("關閉");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  await audit("街坊");
  await tap("蹲下");
  await tap("站起");
  await tap("手電筒");
  await tap("觀察");
  await page.locator(".quick").tap();
  await audit("背包");
  await tap("回到街坊");
  await tap("地圖");
  await audit("地圖");
  await tap("關閉");
  await page.locator(".mission").tap();
  await audit("旅程");
  await tap("關閉");
  for (const menu of ["旅程", "夥伴", "觀察筆記", "操作", "設定"]) {
    await tap("暫停");
    if (menu === "旅程") await audit("暫停");
    await tap(menu);
    await expect(page.locator("article h2").first()).toHaveText(menu);
    if (menu !== "旅程") await audit(menu);
    await tap("關閉");
  }
  await tap("暫停");
  await tap("設定");
  await tap("返回主選單");
  await audit("離開確認");
  await tap("不存檔返回主選單");
  await expect(page.locator("footer")).toContainText("手動存檔至雲端");
  await expect(page.getByText("繼續遊戲")).toHaveCount(0);
  await tap("原版短篇");
  await page.locator(".hud").waitFor();
  await tap("暫停");
  await tap("重新開始");
  await tap("不存檔重新開始");
  await page.locator(".hud").waitFor();
  await tap("暫停");
  await tap("返回主選單");
  await tap("不存檔返回主選單");
  await expect(page.locator("footer")).toContainText("手動存檔至雲端");
  expect(errors).toEqual([]);
  console.log("Phone button and control checks", count);
});
