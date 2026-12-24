import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
for (const error of ["SecurityError", "QuotaExceededError"]) {
  test(error + " keeps gameplay and export available", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript((name) => {
      if (name === "SecurityError") {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("No storage", name);
          },
        });
      } else {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k === "fog.trip.1" && this.getItem(k))
            throw new DOMException("Store full", name);
          write.call(this, k, v);
        };
      }
    }, error);
    await page.goto("/?seed=77");
    await page.getByText("開始新遊戲").click();
    await page.locator(".hud").waitFor();
    await page.keyboard.press("f");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("status")).toContainText(
      error === "SecurityError" ? "禁止" : "空間不足",
    );
    if (error === "QuotaExceededError") {
      const old = await page.evaluate(() =>
        localStorage.getItem("fog.trip.1")!,
      );
      const prior = JSON.parse(old);
      expect(prior.version).toBe(2);
      expect(prior.state.p.lamp).toBe(false);
    }
    const saving = page.waitForEvent("download");
    await page.getByRole("button", { name: "匯出旅程" }).click();
    const file = JSON.parse(
      await readFile(await (await saving).path(), "utf8"),
    );
    expect(file.version).toBe(2);
    expect(file.state.p.lamp).toBe(true);
    expect(file.state.book.chapter).toBe(1);
    expect(errors).toEqual([]);
  });
}

test("pagehide after pause preserves a different, recoverable backup", async ({
  page,
}) => {
  await page.goto("/?seed=77");
  await page.getByText("開始新遊戲").click();
  await page.locator(".hud").waitFor();
  await page.keyboard.press("f");
  await page.keyboard.press("Escape");
  const read = () =>
    page.evaluate(() => {
      const raw = localStorage.getItem("fog.trip.1")!;
      const backup = localStorage.getItem("fog.trip.1.backup")!;
      return [
        JSON.parse(raw).state.p.lamp,
        JSON.parse(backup).state.p.lamp,
        JSON.parse(raw).savedAt,
        JSON.parse(backup).savedAt,
      ];
    });
  const before = await read();
  expect(before.slice(0, 2)).toEqual([true, false]);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide")),
  );
  expect(await read()).toEqual(before);
});
