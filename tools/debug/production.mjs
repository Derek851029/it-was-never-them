import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const app = await preview({
  preview: { host: "127.0.0.1", port: 5199, strictPort: true },
});
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" ||
      /GPUValidationError|INVALID_OPERATION|uncaptured error/i.test(m.text())
    )
      errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const key = (s) => page.keyboard.press(s);
  await page.goto("http://127.0.0.1:5199/?seed=77&measure=1");
  const cloud = (await page.locator("footer").innerText()).includes("雲端");
  const cloudFiles = [];
  page.on("request", (r) => {
    if (
      r.url().includes("/rest/v1/game_saves") &&
      ["POST", "PATCH"].includes(r.method())
    ) {
      const body = r.postDataJSON();
      cloudFiles.push(JSON.parse(body.payload));
    }
  });
  async function save() {
    await page
      .getByRole("button", {
        name: cloud ? "手動存檔至雲端" : "手動存檔",
        exact: true,
      })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: cloud ? "手動存檔完成 · 雲端欄位" : "手動存檔完成" })
      .waitFor();
  }
  await page.locator("nav button").first().click();
  await page.locator(".hud").waitFor();
  assert.equal(await page.evaluate(() => Reflect.has(window, "fog")), false);
  await key("F3");
  assert.equal(await page.locator("article").count(), 0);
  mkdirSync("test-results", { recursive: true });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: "test-results/production.jpg" });
  const walking = Date.now();
  await page.keyboard.down("w");
  try {
    await page
      .locator(".tip")
      .filter({ hasText: "E 青田里超市" })
      .waitFor({ timeout: 8000 });
    console.log("Walking to the supermarket (ms)", Date.now() - walking);
  } catch (error) {
    console.error(
      "Door prompt missing",
      await page.locator("body").innerText(),
      errors,
    );
    await page.screenshot({ path: "test-results/production-door-failure.jpg" });
    throw error;
  } finally {
    await page.keyboard.up("w");
  }
  await key("e");
  await key("e");
  await page.getByRole("button", { name: /狗飼料/ }).click();
  assert.match(await page.locator("article").innerText(), /408/);
  await key("Escape");
  await key("b");
  assert.match(await page.locator(".hud").innerText(), /獎金 \+\$20/);
  await key("v");
  assert.match(
    await page.locator(".history-entry").first().innerText(),
    /青田里超市/,
  );
  assert.match(await page.locator("article").innerText(), /林蔭路餵食班/);
  await key("v");
  await key("q");
  await key("Tab");
  assert.match(await page.locator("article").innerText(), /狗飼料\s*×\s*1/);
  await page.keyboard.press("Escape");
  await key("Escape");
  assert.equal(await page.getByText("匯出效能取樣").count(), 0);
  assert.equal(cloudFiles.length, 0);
  await save();
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  assert.equal(await page.evaluate(() => Reflect.has(window, "fog")), false);
  await key("v");
  assert.match(await page.locator("article").innerText(), /林蔭路餵食班/);
  await key("v");
  await key("Tab");
  assert.match(await page.locator("article").innerText(), /428/);
  assert.match(await page.locator("article").innerText(), /狗飼料\s*×\s*1/);
  await page.getByText("重新開始").click();
  if (cloud) await page.getByText("不存檔重新開始").click();
  await page.locator(".hud").waitFor();
  await key("Tab");
  assert.match(await page.locator("article").innerText(), /420/);
  if (cloud) {
    await key("Escape");
    await key("Escape");
    assert.equal(cloudFiles.length, 1);
    await save();
  }
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  const disk = await page.evaluate(() =>
    Object.keys(localStorage)
      .map((k) => k.replace(/^sb-[\w-]+-auth-token$/, "auth"))
      .sort(),
  );
  assert.deepEqual(
    cloud ? disk : disk.filter((k) => !/^fog\.trip\.[123](\.backup)?$/.test(k)),
    cloud ? ["auth"] : [],
  );
  const files = cloud
    ? cloudFiles
    : await page.evaluate(() =>
        [1, 2].map((i) => JSON.parse(localStorage.getItem("fog.trip." + i))),
      );
  assert.deepEqual(
    files.map((f) => f.state.pack.cash),
    [428, 420],
  );
  assert.deepEqual(
    files.map((f) => f.state.book.log.some((e) => e.id === "list")),
    [true, false],
  );
  if (cloud) {
    await page.getByText("返回主選單").click();
    await page.getByText("存檔管理").click();
    for (const [i, row] of (await page.locator(".save-row").all())
      .slice(0, 2)
      .entries()) {
      await row.getByText("刪除").click();
      await row.getByText("確認刪除").click();
      await page
        .locator(".cloud-save")
        .filter({ hasText: i === 0 ? "雲端已同步" : "手動存檔至雲端" })
        .waitFor();
    }
    await page.reload();
    await page
      .locator("footer")
      .filter({ hasText: "手動存檔至雲端" })
      .waitFor();
    assert.equal(await page.getByText("繼續遊戲").count(), 0);
  }
  assert.deepEqual(errors, []);
  console.log("Production controls, store, reset and debug isolation OK");
} finally {
  await browser.close();
  await app.close();
}
