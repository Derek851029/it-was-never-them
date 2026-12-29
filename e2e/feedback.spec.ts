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
    const monster = () =>
      page.evaluate(() => {
        const { g } = window.fog;
        const scene = Reflect.get(window.fog, "scene");
        const crest = scene.getMeshByName("split crest");
        let rig = crest;
        while (rig && rig.name !== "animal") rig = rig.parent;
        return (
          rig && {
            scale: rig.scaling.y / g.pets[1].scale,
            tilt: Math.abs(crest.parent.rotationQuaternion.z),
            id: rig.metadata.animalId,
            elapsed:
              g.time -
              (g.events.find((e) => e.stage === "Neutralized")?.at ?? g.time),
          }
        );
      });
    expect((await monster()).scale).toBeGreaterThan(1.72);
    await pulse.tap();
    await expect(page.locator(".tip")).toContainText("擊退怪物");
    expect(
      await page.evaluate(() => [
        window.fog.g.story.kills,
        window.fog.g.pack.bag[11],
      ]),
    ).toEqual([1, 0]);
    await page.waitForFunction(() => {
      const g = window.fog.g;
      return (
        g.time - g.events.find((e) => e.stage === "Neutralized")!.at >= 0.86
      );
    });
    const down = await monster();
    expect(down?.id).toBe(1);
    expect(down?.tilt).toBeGreaterThan(0.45);
    expect(down?.elapsed).toBeLessThan(1.55);
    await page.screenshot({ path: "test-results/phone-collapse.jpg" });
    await expect.poll(monster).toBeFalsy();
    const elapsed = await page.evaluate(() => {
      const g = window.fog.g;
      return g.time - g.events.find((e) => e.stage === "Neutralized")!.at;
    });
    expect(elapsed).toBeGreaterThanOrEqual(1.55);
    expect(elapsed).toBeLessThan(2.5);
  });
  test("a phone shows the fatal attack before game over and clears it on retry", async ({
    page,
  }) => {
    await page.goto("/?seed=77");
    await page.getByText("原版短篇").tap();
    await page.locator(".hud").waitFor();
    await page.evaluate(() => {
      const { g, refresh } = window.fog;
      const m = g.pets[1];
      g.travel(g.blocks[m.room]);
      Object.assign(m, { stage: "Transformed", x: 0, z: -2.5, yaw: Math.PI });
      g.p.hp = 1;
      refresh();
    });
    await expect(page.locator(".last-bite")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("h2")).toHaveCount(0);
    await page.waitForFunction(
      () => (window.fog.g.fatalBite?.progress ?? 0) > 0.33,
    );
    await page.screenshot({ path: "test-results/phone-last-bite.jpg" });
    await expect(page.locator("h2")).toHaveText("迷失霧港");
    await page.getByText("回到安全檢查點").tap();
    await expect(page.locator(".hud")).toBeVisible({ timeout: 30000 });
    await expect(page.locator("canvas")).toHaveCSS("opacity", "1");
  });
});
