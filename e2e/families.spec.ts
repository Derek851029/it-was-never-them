import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
test("the radio shows a refused handoff in place, requires consent and retains a reunion across reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const tap = async (name: string) =>
    page.getByRole("button", { name, exact: true }).tap({ timeout: 5000 });
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").tap();
  await page.locator(".hud").waitFor();
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.trip.book.chapter = 3;
    g.trip.book.decision = "warn";
    g.trip.record(g, "camp", "營地");
    g.story.level = 2;
    g.refuge.state.installed.push("radio");
    g.fed.add(0);
    g.discovered.add(1);
    g.evacuated = true;
    const a = g.pets[22];
    g.travel(g.blocks[a.home]);
    Object.assign(g.p, { x: a.x, z: a.z - 0.3 });
    g.focus = a.id;
    g.pack.add(0);
    refresh();
  });
  await tap("觀察");
  await page.evaluate(() => window.fog.g.key("f"));
  await tap("觀察");
  await page.locator(".mission").tap();
  const radio = page.locator(".families summary");
  await radio.tap();
  await tap("接通家人的聲音 · 琥珀");
  const entry = page.locator(".dispatch").filter({ hasText: "琥珀" });
  await expect(entry).toContainText("狗飼料");
  await tap("關閉");
  await tap("餵食");
  await tap("邀請");
  expect(await page.evaluate(() => window.fog.g.pets[22].command)).toBe(
    "follow",
  );
  // Isolate the last metre of a delivery. The long walk separately runs the
  // entire escort in the same world used for the twelve errands.
  await page.evaluate(() => {
    const { g, refresh } = window.fog;
    g.travel();
    const camp = g.trip.address(g, "停車場");
    Object.assign(g.p, camp.door);
    Object.assign(g.pets[22], camp.door, {
      room: -1,
      stage: "Exposed",
      exposure: 1,
    });
    g.key("v");
    refresh();
  });
  await radio.tap();
  await tap("交給家人 · 琥珀");
  await tap("確定讓琥珀留下");
  await expect(entry.getByRole("status")).toContainText("志工攔下");
  await entry.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/phone-refusal.jpg" });
  await tap("關閉");
  await page.waitForFunction(() => window.fog.g.pets[22].exposure === 0, null, {
    timeout: 5500,
  });
  await page.locator(".mission").tap();
  await radio.tap();
  await tap("交給家人 · 琥珀");
  await tap("再陪我一會");
  await expect(radio).toContainText("重逢 0");
  await tap("交給家人 · 琥珀");
  await tap("確定讓琥珀留下");
  await expect(entry).toContainText("和家人在營地帳篷裡");
  await expect(radio).toContainText("重逢 1");
  expect(
    await page
      .locator("article")
      .evaluate((a) => a.scrollWidth <= a.clientWidth),
  ).toBe(true);
  await tap("關閉");
  await tap("暫停");
  await page.reload();
  await page.getByText("繼續遊戲").tap();
  await page.locator(".hud").waitFor();
  await page.locator(".mission").tap();
  await radio.tap();
  await expect(radio).toContainText("重逢 1");
  await expect(entry).toContainText("和家人在營地帳篷裡");
  expect(errors).toEqual([]);
});
