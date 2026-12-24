import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1320, height: 880 } });
try {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(pathToFileURL(process.cwd() + "/docs/PASS2.html").href);
  const n = await page.evaluate(async () => {
    const hit = new Set();
    const check = async () => {
      for (const im of document.images) {
        await im.decode();
        if (im.naturalWidth !== 960 || im.naturalHeight !== 600)
          throw Error(im.src);
        hit.add(im.src);
      }
    };
    for (let k = 0; k < 9; k++) {
      document.querySelectorAll("nav button")[k].click();
      if (k === 2) {
        for (let j = 0; j < 60; j++) {
          const s = document.querySelector("input");
          s.value = j;
          s.oninput();
          await check();
        }
        continue;
      }
      for (let j = 0; j < (k === 1 ? 9 : 1); j++) {
        if (k === 1) {
          const s = document.querySelector("#options select");
          s.value = j;
          s.onchange();
        }
        const count = document.querySelectorAll("#options button").length;
        for (let i = 0; i < count; i++) {
          document.querySelectorAll("#options button")[i].click();
          await check();
        }
        await check();
      }
    }
    return hit.size;
  });
  assert.equal(n, 400);
  console.log(n, "unique photos verified");
  await page.locator("nav button").nth(1).click();
  await page.locator("#options button").nth(4).click();
  await page.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode())),
  );
  await page.locator("nav button").nth(2).click();
  await page.locator("#play").click();
  await page.waitForFunction(() => +document.querySelector("input").value > 3);
  await page.locator("#play").click();
  await page.setViewportSize({ width: 380, height: 690 });
  for (let i = 0; i < 9; i++) {
    await page.locator("nav button").nth(i).click();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + i,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
