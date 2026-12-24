import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
test("touch-only exploration, concurrent steering and looking, shop and feeding", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const tap = (name: string) =>
    page.getByRole("button", { name, exact: true }).tap({ timeout: 9000 });
  await page.goto("/?seed=42");
  await page.locator("nav button").first().tap();
  await expect(page.locator(".stick")).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "test-results/portrait.jpg" });
  const session = await page.context().newCDPSession(page);
  const dispatch = (
    type: "touchStart" | "touchMove" | "touchCancel" | "touchEnd",
    ...touchPoints: { x: number; y: number; id: number }[]
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  const center = async () => {
    const r = (await page.locator(".stick").boundingBox())!;
    return { id: 1, x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const left = await center();
  const forward = { ...left, y: left.y - 43 };
  await dispatch("touchStart", left);
  await dispatch("touchMove", forward);
  await tapDoor();
  async function tapDoor() {
    await expect(page.getByText("進門", { exact: true })).toBeVisible({
      timeout: 12000,
    });
    await dispatch("touchEnd");
    await tap("進門");
  }
  await tap("購物");
  await page
    .locator("article")
    .getByRole("button", { name: /狗飼料/ })
    .tap();
  await expect(page.locator("article")).toContainText("408");
  await tap("關閉");
  await tap("離開");
  await page.setViewportSize({ width: 844, height: 390 });
  await tap("蹲下");
  await expect.poll(() => page.evaluate(() => window.fog.g.p.low)).toBeTruthy();
  await tap("站起");
  const stick = await center(),
    view = { id: 2, x: 450, y: 150 };
  await dispatch("touchStart", stick, view);
  await dispatch(
    "touchMove",
    { ...stick, y: stick.y - 58 },
    { ...view, x: 525, y: 180 },
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { p, stick } = window.fog.g;
        return (
          p.pitch > 0.25 && p.yaw > Math.PI + 0.2 && stick.run && p.noise === 6
        );
      }),
    )
    .toBeTruthy();
  await dispatch("touchCancel");
  await expect.poll(() => page.evaluate(() => window.fog.g.p.noise)).toBe(0);
  await page.evaluate(() => {
    const { p, pets } = window.fog.g;
    Object.assign(p, { x: pets[0].x, z: pets[0].z - 2, yaw: 0, pitch: 0.42 });
  });
  await tap("觀察");
  await tap("餵食");
  await expect.poll(() => page.evaluate(() => window.fog.g.fed.size)).toBe(1);
  expect(await page.evaluate(() => window.fog.g.pack.bag[0])).toBe(0);
  await page.screenshot({ path: "test-results/landscape.jpg" });
  await tap("拍照");
  await page.waitForFunction(() =>
    window.fog.g.photos.some((pic) => !pic.note),
  );
  await tap("地圖");
  await tap("放大");
  await expect(page.locator(".tabs")).toContainText("150%");
  await tap("關閉");
  await tap("暫停");
  await tap("觀察筆記");
  await expect(page.locator("article")).toContainText("動物圖鑑");
  await tap("關閉");
  const idle = await center();
  await dispatch("touchStart", idle);
  await dispatch("touchMove", { ...idle, x: idle.x + 3 });
  expect(await page.evaluate(() => window.fog.g.stick.x)).toBe(0);
  await dispatch("touchMove", { ...idle, x: idle.x + 39 });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.p.noise))
    .toBeGreaterThan(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => window.fog.g.p.noise)).toBe(0);
  await dispatch("touchCancel");
  await page.locator(".quick").tap();
  await expect(page.locator("h2")).toHaveText("背包");
  await tap("關閉");
  await tap("暫停");
  await tap("重新開始");
  await expect(page.locator(".stick")).toBeVisible({ timeout: 60000 });
  expect(await page.evaluate(() => window.fog.g.fed.size)).toBe(0);
  expect(errors).toEqual([]);
});
