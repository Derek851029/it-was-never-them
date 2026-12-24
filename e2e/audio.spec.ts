import { test, expect } from "@playwright/test";
test("decoded Foley, continuous ambience, motion and pause / teardown use real Web Audio", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(() => {
    const record = { sources: [] as AudioBufferSourceNode[], oscillators: 0 };
    Object.assign(window, { record });
    const create = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      const node = create.call(this);
      record.sources.push(node);
      return node;
    };
    const osc = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      record.oscillators++;
      return osc.call(this);
    };
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  const state = () =>
    page.evaluate(() => {
      const { sources, oscillators } = Reflect.get(window, "record") as {
        sources: AudioBufferSourceNode[];
        oscillators: number;
      };
      return {
        state: sources[0]?.context.state,
        loops: sources.filter(
          (s) => s.loop && s.loopEnd > s.loopStart && s.buffer!.duration > 40,
        ).length,
        count: sources.length,
        oscillators,
      };
    });
  await page.keyboard.down("w");
  await expect.poll(async () => (await state()).count).toBeGreaterThan(3);
  await page.keyboard.up("w");
  expect(await state()).toMatchObject({
    state: "running",
    loops: 3,
    oscillators: 0,
  });
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await state()).state).toBe("suspended");
  await page.getByText("回到街坊").click();
  await expect.poll(async () => (await state()).state).toBe("running");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect.poll(async () => (await state()).state).toBe("suspended");
  await page.getByText("重新開始").click();
  await expect.poll(async () => (await state()).state).toBe("closed");
  await page.locator(".hud").waitFor({ timeout: 60000 });
  await page.keyboard.press("f");
  await expect.poll(async () => (await state()).loops).toBe(6);
  expect(errors).toEqual([]);
});

test("pause and resume audio without waiting for a graphics frame", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () {
      Object.assign(window, { audibleContext: this });
      return create.call(this);
    };
  });
  await page.goto("/?seed=77");
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor({ timeout: 60000 });
  await page.keyboard.press("f");
  const state = () =>
    page.evaluate(() => Reflect.get(window, "audibleContext")?.state);
  await expect.poll(state).toBe("running");
  await page.evaluate(() => Reflect.get(window.fog, "engine").stopRenderLoop());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "暫停" })).toBeVisible();
  await expect.poll(state).toBe("suspended");
  await page.getByText("回到街坊").click();
  await expect.poll(state).toBe("running");
});
