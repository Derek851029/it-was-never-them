import { test, expect } from "@playwright/test";
import foley from "../packages/content/foley.json" with { type: "json" };
const { clips } = foley;

test("the shelter dog knocks on a moving door, copies the fourth tap and remembers the choice", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() => {
    const starts: number[][] = [];
    Reflect.set(window, "sounds", starts);
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      start.call(this, when, offset, duration);
      if (this.buffer && !this.loop) starts.push([offset ?? 0, duration ?? 0]);
    };
  });
  const played = () =>
    page.evaluate(() => Reflect.get(window, "sounds") as number[][]);
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").click();
  await expect(page.locator('.hud [aria-label="飢餓值"]')).toBeVisible({
    timeout: 60000,
  });
  await page.keyboard.press("v");
  await expect(page.locator(".chapter-note")).toContainText("阿禾的留言");
  await page.keyboard.press("v");
  await page.evaluate(() => {
    const { g } = window.fog;
    g.story.level = 1;
    g.trip.record(g, "camp", "營地");
    Object.assign(g.p, g.blocks[0].door);
  });
  await page.keyboard.press("e");
  await expect(page.locator(".tip")).toContainText("敲門");
  await page.waitForFunction(
    () =>
      Math.abs(
        Reflect.get(window.fog, "scene").getMeshByName("front door")?.rotation
          .y,
      ) > 0.025,
  );
  await page.screenshot({ path: "test-results/knocking.jpg" });
  await expect
    .poll(
      async () =>
        (await played()).filter(([at]) => at === clips.knock[0]).length,
    )
    .toBe(2);
  expect((await played()).map(([at]) => at)).toContain(clips.bark2[0]);
  await page.keyboard.press("e");
  await page.getByText("多敲一下試探牠").click();
  await expect(page.locator(".door-story")).toContainText("走廊盡頭");
  await expect(
    page.locator("article p").filter({ hasText: "走廊盡頭" }),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect
    .poll(
      async () =>
        (await played()).filter(
          ([at, len]) => at === clips.knock[0] && len === 0.33,
        ).length,
    )
    .toBe(2);
  await page.keyboard.press("v");
  await expect(page.locator(".history-entry").first()).toContainText("第四下");
  await page.keyboard.press("v");
  await page.keyboard.press("Escape");
  await page.getByText("手動存檔", { exact: true }).click();
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("e");
  await expect(page.locator(".door-story")).toContainText("走廊盡頭");
  await expect(page.getByText("多敲一下試探牠")).toHaveCount(0);
  await page.getByText(/搬櫃子抵住門/).click();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.fog.g.knocking)).toBeUndefined();
  expect(errors).toEqual([]);
});

test.describe("touch sprint and pulse", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  test("sprint at the edge of the stick and spend ammo on hits only", async ({
    page,
  }) => {
    await page.goto("/?seed=77");
    await page.getByText("原版短篇").tap();
    await page.locator(".hud").waitFor();
    const stick = page.locator(".stick"),
      r = (await stick.boundingBox())!;
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - r.width * 0.4);
    await expect(stick).toHaveAttribute("data-running", "true");
    expect(await page.evaluate(() => window.fog.g.p.noise)).toBe(6);
    await page.mouse.up();
    await page.evaluate(() => {
      const { g, refresh } = window.fog;
      g.pack.bag[11] = 2;
      refresh();
    });
    const pulse = page.getByRole("button", { name: "脈衝", exact: true });
    await pulse.tap();
    await expect(page.locator(".tip")).toContainText("擊暈");
    expect(await page.evaluate(() => window.fog.g.pack.bag[11])).toBe(2);
    await page.evaluate(() => {
      const { g, refresh } = window.fog;
      const a = g.pets[1];
      g.travel(g.blocks[a.room]);
      g.fed.add(0);
      g.afterMeal(a);
      Object.assign(a, { x: 0, z: -1.3, yaw: Math.PI });
      g.notice = 0;
      refresh();
    });
    await expect(page.locator(".tip")).toContainText("變形中");
    await pulse.tap();
    await expect(page.locator(".tip")).toContainText("等牠成形");
    await expect(page.locator(".pulse-wave")).toHaveCount(0);
    expect(await page.evaluate(() => window.fog.g.pack.bag[11])).toBe(2);
    await expect(page.locator(".tip")).toContainText("脈衝擊暈 × 2", {
      timeout: 10000,
    });
    expect(await page.evaluate(() => window.fog.g.pets[1].stage)).toBe(
      "Transformed",
    );
    await pulse.tap();
    await expect(page.locator(".pulse-wave")).toBeVisible();
    await expect(page.locator(".tip")).toContainText("共振彈 × 1");
    await page.waitForFunction(
      () => window.fog.g.story.cool <= window.fog.g.time,
    );
    await page.screenshot({ path: "test-results/phone-hit.jpg" });
    await pulse.tap();
    await expect(page.locator(".tip")).toContainText("擊退怪物");
    expect(
      await page.evaluate(() => [
        window.fog.g.story.kills,
        window.fog.g.pack.bag[11],
      ]),
    ).toEqual([1, 0]);
  });
});
