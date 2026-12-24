import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("a device can export live draw metrics without an inspector or a backend", async ({
  page,
}) => {
  await page.goto("/?measure=1");
  await page.getByText("開始新遊戲").click();
  await page.locator(".hud").waitFor();
  await page.waitForFunction(() => window.fog.g.tick >= 40);
  await page.keyboard.press("Escape");
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "匯出效能取樣" }).click();
  const profile = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  expect(profile.firstFrameMs).toBeGreaterThan(0);
  expect(profile.partial.draws).toBeGreaterThan(0);
  expect(profile.partial.triangles).toBeGreaterThan(0);
  expect(profile.partial.p95Ms).toBeGreaterThan(0);
  expect(profile.partial.resources.assets.peak).toBeGreaterThan(0);
  expect(profile.partial.resources.backend).toMatch(/^WebG(PU|L)$/);
  expect(
    await page.evaluate(() => localStorage.getItem("fog.trip.1")),
  ).not.toContain("firstFrameMs");
});
