import { test, expect } from "@playwright/test";
test("household errands require a new frame, survive reload and share the camp with the main story", async ({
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
  await page.locator(".hud").waitFor();
  const home = async (n: number) =>
    page.evaluate((n) => {
      const { g, refresh } = window.fog;
      g.travel(g.streets.location(g, n));
      refresh();
    }, n);
  await home(0);
  await key("n");
  await home(5);
  await key("n");
  await expect(page.locator(".tip")).toContainText("拍一張照片");
  await key("p");
  await page.waitForFunction(() => !!window.fog.g.photos.length);
  await key("n");
  await key("Escape");
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  await home(7);
  await key("n");
  await key("v");
  await expect(page.locator("article")).toContainText("沒有地址的信　結案");
  await key("v");
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel();
    g.trip.book.chapter = 3;
    g.trip.record(g, "ferry", "救出街坊");
    Object.assign(g.p, g.trip.address(g, "停車場").door, { yaw: 0 });
    refresh();
  });
  await key("b");
  await page.waitForFunction(() => window.fog.g.trip.has("camp"));
  await page.waitForFunction(() => window.fog.g.visiblePeople.length >= 2);
  await page.waitForTimeout(950);
  await page.screenshot({ path: "test-results/camp.jpg" });
  await page.evaluate(() => {
    const { g } = window.fog;
    const b = g.trip.address(g, "停車場");
    Object.assign(g.p, { x: b.x - 2, z: b.z - 3 });
  });
  await key("e");
  await expect(page.locator(".tip")).toContainText("多虧你");
  expect(errors).toEqual([]);
});
