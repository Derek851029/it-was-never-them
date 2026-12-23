import { test, expect } from "@playwright/test";
test("street conversation and rain recall share household identity", async ({
  page,
}) => {
  await page.goto("/?seed=4");
  await page.locator("nav button").first().click();
  await expect(page.locator(".hud")).toBeVisible({ timeout: 60000 });
  const id = await page.evaluate(() => {
    const g = window.fog.g,
      n = g.people.find((n) => n.id % 4 === 3)!,
      b = g.blocks[n.id];
    Object.assign(g.p, {
      x: b.x,
      z: b.door.z - b.dir * 3.35,
      yaw: b.dir === 1 ? 0 : Math.PI,
      pitch: 0.21,
    });
    g.p.x = g.visiblePeople.find((person) => person.n === n)!.x;
    return n.id;
  });
  await expect(page.locator(".tip")).toHaveText("E 和街坊聊聊");
  await page.keyboard.press("e");
  expect(
    await page.evaluate(
      (id) => window.fog.g.people.find((n) => n.id === id)?.relation,
      id,
    ),
  ).toBe(1);
  await page.screenshot({ path: "test-results/neighbor.jpg" });
  await page.evaluate(() => {
    window.fog.g.weather = "雨";
  });
  await expect
    .poll(() => page.evaluate(() => window.fog.g.visiblePeople.length))
    .toBe(0);
});
