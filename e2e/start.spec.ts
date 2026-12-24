import { test, expect } from "@playwright/test";
test("memory only", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("[data-session]");
  await expect(root).toContainText("牠不是牠");
  const seed = await root.getAttribute("data-session");
  await page.reload();
  await expect(root).toBeVisible();
  expect(await root.getAttribute("data-session")).not.toBe(seed);
});

test("new journey and its chapter label fit first-run and returning menus", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  const entry = page.getByRole("button", {
    name: /^開始新遊戲\s+五章旅程\s*⟶$/,
  });
  const fit = async () => {
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
      [812, 375],
      [480, 320],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(entry).toBeVisible();
      const row = await entry.evaluate((button) => {
        const label = button.firstChild!,
          subtitle = button.querySelector("span")!;
        const lines = (node: Node) => {
          const r = document.createRange();
          r.selectNodeContents(node);
          return new Set(
            [...r.getClientRects()]
              .filter((b) => b.width > 0)
              .map((b) => Math.round(b.top)),
          ).size;
        };
        const title = button.closest(".title")!;
        return [
          lines(label),
          lines(subtitle),
          button.scrollWidth <= button.clientWidth,
          title.scrollWidth <= title.clientWidth,
        ];
      });
      expect(row, String(width)).toEqual([1, 1, true, true]);
    }
  };
  await fit();
  await page.setViewportSize({ width: 1280, height: 800 });
  await entry.click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  await page.reload();
  await expect(page.getByRole("button", { name: /繼續遊戲/ })).toBeVisible();
  await fit();
});
