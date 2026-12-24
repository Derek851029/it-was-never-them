import foley from "../packages/content/foley.json" with { type: "json" };
import { test, expect } from "@playwright/test";
test("door survey records only a recent audible call, the mixer plays it once", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() => {
    const entries: number[] = [];
    Object.assign(window, { entries });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number,
    ) {
      entries.push(offset);
      start.call(this, when, offset, duration);
    };
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  await page.keyboard.press("f");
  await page.waitForFunction(() => Reflect.get(window, "entries").length >= 3);
  const cat = await page.evaluate(() => {
    const { g } = window.fog,
      a = g.pets[1],
      b = g.blocks[a.room];
    Object.assign(g.p, b.door);
    g.time = 6 * ((3 - ((g.seed + b.id) % 3)) % 3);
    g.key("r");
    if (!g.notes["B" + b.id]?.history[0]?.includes("四周安靜"))
      throw Error("unheard call");
    return a.breed === 8;
  });
  const offset = cat ? foley.clips.meow2[0] : foley.clips.bark2[0];
  await page.waitForFunction(
    (offset) =>
      window.fog.g.doorCall && Reflect.get(window, "entries").includes(offset),
    offset,
    { timeout: 8000 },
  );
  await page.keyboard.press("r");
  await expect(page.locator(".tip")).toContainText("門後傳來短促的叫聲");
  await page.keyboard.press("j");
  await expect(page.locator("article")).toContainText("門後傳來短促的叫聲");
  expect(
    await page.evaluate(
      (offset) =>
        Reflect.get(window, "entries").filter((s: number) => s === offset)
          .length,
      offset,
    ),
  ).toBe(1);
  await page.screenshot({ path: "test-results/door-field.jpg" });
  expect(errors).toEqual([]);
});
