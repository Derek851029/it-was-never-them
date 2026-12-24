// Exercise normal controls with simulation readback only. Requires pnpm dev.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const campaign = process.argv.includes("--campaign");
const dates = [];
let strike = Date.now();
const survey = campaign && process.argv.includes("--all-cases");
const resume = survey && process.argv.includes("--resume-cases");
const fieldwork = survey || (campaign && process.argv.includes("--fieldwork"));
const trace = process.argv.includes("--trace");
const second = process.argv.includes("--seed-42");
if (fieldwork && second)
  throw Error(
    "The street itinerary is for 77. Use --campaign --seed-42 for the second story walk.",
  );
const seed = second ? 42 : 77;
console.log("seed", seed);
const prefix =
  "test-results/" +
  (second ? "seed42-" : "") +
  (survey ? "survey-" : "") +
  (campaign ? "campaign-" : "") +
  (trace ? "trace-" : "");
const browser = await chromium.launch({
  ...(process.env.TEST_CHROME === "1" ? { channel: "chrome" } : {}),
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  ...(resume ? { storageState: prefix + "slot.json" } : {}),
  viewport: { width: 1120, height: 720 },
});
mkdirSync("test-results", { recursive: true });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (
    m.type() === "error" ||
    /GPUValidationError|INVALID_OPERATION|uncaptured error/i.test(m.text())
  )
    errors.push(m.text());
});
const key = (k) => page.keyboard.press(k);
const button = (name) =>
  page.getByRole("button", { name, exact: true }).click({ timeout: 4000 });
// Solved notes for the two fixed worlds, expressed as the same
// selections, rotations and footsteps available to a keyboard/touch player.
// No simulation writes and no access to the live puzzle answer.
async function investigate(n) {
  await key("v");
  const sheet = page.locator(".dossier");
  await sheet.waitFor({ timeout: 5000 });
  const press = async (name, values) => {
    for (const i of values)
      await sheet.locator(name).nth(i).click({ timeout: 2500 });
  };
  if (n === 1) {
    const notes = second
      ? [
          "花布",
          "飛盤",
          "青繩",
          "鈴鐺",
          "紅結",
          "小毯",
          "銅扣",
          "舊鞋",
          "木珠",
          "鳥笛",
          "黑皮",
          "陶碗",
        ]
      : [
          "花布",
          "飛盤",
          "銅扣",
          "舊鞋",
          "青繩",
          "鳥笛",
          "木珠",
          "陶碗",
          "紅結",
          "小毯",
          "黑皮",
          "鈴鐺",
        ];
    for (const [i, label] of notes.entries())
      await sheet.locator("select").nth(i).selectOption({ label });
  }
  if (n === 2)
    await press(
      ".strip",
      second ? [7, 6, 5, 3, 8, 9, 4, 0] : [1, 6, 8, 4, 5, 9, 2, 7],
    );
  if (n === 3)
    await press(
      ".trail button",
      [
        11, 10, 4, 3, 2, 8, 14, 13, 7, 1, 0, 6, 12, 18, 19, 20, 21, 15, 16, 17,
        23, 29, 28, 27, 33, 32, 26, 25, 24, 30, 31,
      ],
    );
  if (n === 4)
    await press(
      ".pipes button",
      Array.from(
        second
          ? "313213111100211011121201132013031301"
          : "310220120303030000132103231003133230",
        (v, i) => Array(Number(v)).fill(i),
      ).flat(),
    );
  if (n === 5)
    await press(
      ".lantern button",
      Array.from(
        second
          ? "0001000000111000010001101011100100111000000100000011100011111111"
          : "0100001011100111111111111011110101111110011001100011110000011000",
        (v, i) => (v === "1" ? [i] : []),
      ).flat(),
    );
  await sheet.locator("h3").scrollIntoViewIfNeeded();
  await page.screenshot({ path: prefix + "sheet-" + n + ".jpg" });
  await button("核對紀錄");
  assert.match(await sheet.innerText(), /已核對/);
  console.log("journal", n, await sheet.locator("h3").innerText());
  if (n !== 2) {
    await sheet
      .locator(".file-choice")
      .nth(trace ? 0 : 1)
      .click();
    await key("v");
  }
}
async function info() {
  return page.evaluate(() => {
    const g = window.fog.g;
    return {
      p: g.p,
      time: g.time,
      room: g.local,
      goal: g.story.goal(g),
      hint: g.prompt,
      door: g.door?.name,
      panel: g.panel,
      health: g.p.hp,
      end: g.end,
    };
  });
}
async function walk(x, z, delta = 0.34) {
  await page.evaluate(
    async ({ x, z, delta }) => {
      const g = window.fog.g,
        p = g.p;
      const start = performance.now(),
        held = new Set();
      const set = (key, down) => {
        if (down === held.has(key)) return;
        window.dispatchEvent(
          new KeyboardEvent(down ? "keydown" : "keyup", { key }),
        );
        if (down) held.add(key);
        else held.delete(key);
      };
      try {
        while (Math.hypot(x - p.x, z - p.z) > delta) {
          if (g.panel || g.end || performance.now() - start > 31000)
            throw Error("unreachable " + x + " / " + z);
          const dx = x - p.x,
            dz = z - p.z,
            c = Math.cos(p.yaw),
            s = Math.sin(p.yaw);
          const h = dx * c - dz * s,
            v = dz * c + dx * s,
            eps = Math.max(0.09, Math.hypot(h, v) * 0.35);
          set("shift", Math.hypot(h, v) > 3.5 && p.stamina > 12);
          set("d", h > eps);
          set("a", h < -eps);
          set("w", v > eps);
          set("s", v < -eps);
          await new Promise(requestAnimationFrame);
        }
      } finally {
        for (const k of held) set(k, false);
      }
    },
    { x, z, delta },
  );
}
try {
  await page.goto(
    (process.env.GAME_URL ?? "http://127.0.0.1:5173") + "/?seed=" + seed,
  );
  if (resume) await page.getByText("繼續遊戲").click();
  else if (campaign) await page.locator("nav button").first().click();
  else await button("原版短篇");
  await page.locator(".hud").waitFor({ timeout: 45000 });
  assert.equal(await page.evaluate(() => window.fog.g.seed), seed);
  const blocks = await page.evaluate(() => window.fog.g.blocks);
  const haunt = await page.evaluate(() => window.fog.g.pets[1].room);
  const chapter = async (n, reload = false) => {
    await page.waitForFunction((n) => window.fog?.g.trip.chapter === n, n, {
      timeout: 5500,
    });
    const elapsed = (Date.now() - strike) / 1000;
    if (n > 1) dates.push(elapsed);
    strike = Date.now();
    console.log("chapter", n, elapsed, (await info()).goal);
    if (reload) {
      await key("Escape");
      await button("手動存檔");
      assert.match(await page.getByRole("status").innerText(), /手動存檔完成/);
      await page.reload();
      await page.getByText("繼續遊戲").click();
      await page.locator(".hud").waitFor();
      assert.equal(await page.evaluate(() => window.fog.g.trip.chapter), n);
    }
  };
  if (campaign && !resume) await chapter(1);
  const visit = async (dest) => {
    const b =
      typeof dest === "number"
        ? blocks[dest]
        : blocks.find((v) => v.kind === dest);
    const pos = await info();
    if (pos.room >= 0) await key("q");
    const { p } = await info();
    const lane = (z) => (Math.abs(z) > 15 ? Math.sign(z) * 21 : 0);
    await walk(p.x, lane(p.z));
    if (lane(p.z) !== lane(b.z)) {
      await walk(0, lane(p.z));
      await walk(0, lane(b.z));
    }
    await walk(b.x, lane(b.z));
    await walk(b.x, b.door.z - b.dir * 0.7);
    await key("e");
    console.log(b.name, Math.round((await info()).time));
    if (!b.out) assert.equal((await info()).room, b.id);
  };
  if (!resume) {
    await visit("超市");
    await key("e");
    for (let i = 0; i < 5; i++)
      await page.getByRole("button", { name: /狗飼料/ }).click();
    if (survey) {
      for (const name of [/貓飼料/, /飲用水/])
        await page.getByRole("button", { name }).click();
    }
    await key("Escape");
    if (campaign) await key("b");
    await key("q");
    await walk(10, 1.6);
    const dog = await page.evaluate(() => {
      const { x, z } = window.fog.g.pets[0];
      return { x, z };
    });
    await walk(dog.x, dog.z - 0.95);
    await page.waitForTimeout(250);
    await key("r");
    for (let i = 0; i < 3; i++) {
      await key("g");
      await page.waitForFunction(
        () => window.fog.g.pets[0].until < window.fog.g.time,
        null,
        { timeout: 7000 },
      );
    }
    await key("t");
    await key("k");
    await button("等待");
    await key("k");
    if (campaign) {
      if (fieldwork) {
        for (let i = 0; i < 3; i++) {
          await key("v");
          await page.locator("summary").filter({ hasText: "街坊委託" }).click();
          const label = await page
            .getByRole("heading", { name: /沒有地址的信/ })
            .locator("..")
            .locator("p")
            .innerText();
          const site = blocks.find((b) => label.includes(b.name) && b.house);
          assert(site);
          await key("v");
          await visit(site.id);
          if (i === 1) {
            await key("p");
            await page.waitForFunction(() =>
              window.fog.g.photos.some((p) => p.room === window.fog.g.local),
            );
          }
          await key("n");
        }
        assert(await page.evaluate(() => window.fog.g.trip.has("side-post")));
      }
      await visit("公園");
      await key("b");
      await visit(haunt);
      await key("b");
      await investigate(1);
      await chapter(2);
      for (const site of ["停車場", "寵物店", "便利店"]) {
        await visit(site);
        await key("b");
      }
      await investigate(2);
      const log = await page.locator("article").innerText();
      const line = log.match(/(左聲道|右聲道|備用線)有喀噠聲/);
      assert(line);
      await button(line[1]);
      await button(trace ? "警告阿禾" : "鎖住外線");
      await page.screenshot({ path: prefix + "case.jpg" });
      await key("v");
    }
    await visit(haunt);
    await page.keyboard.down("c");
    await walk(-1, -3.6);
    async function target() {
      for (let move = 0; move < 24; move++) {
        const step = await page.evaluate(() => {
          const g = window.fog.g;
          const pet = g.pets[1];
          if (g.choices.includes(pet)) return null;
          const origin = { x: g.p.x, z: g.p.z },
            queue = [{ ...origin, path: [] }],
            seen = new Set();
          for (let i = 0; i < queue.length; i++) {
            const q = queue[i];
            if (
              Math.hypot(q.x - pet.x, q.z - pet.z) < 2.35 &&
              g.clear(q, pet)
            ) {
              return q.path.filter((p) => g.clear(origin, p)).at(-1);
            }
            for (const [x, z] of [
              [q.x + 0.4, q.z],
              [q.x - 0.4, q.z],
              [q.x, q.z + 0.4],
              [q.x, q.z - 0.4],
            ]) {
              const k = Math.round(x * 10) + "/" + Math.round(z * 10);
              if (seen.has(k) || !g.walkable(x, z)) continue;
              seen.add(k);
              queue.push({ x, z, path: [...q.path, { x, z }] });
            }
          }
          throw Error(
            "no sightline from " +
              JSON.stringify(origin) +
              " to " +
              pet.x +
              "," +
              pet.z,
          );
        });
        if (!step) break;
        await walk(step.x, step.z, 0.13);
      }
      if (await page.evaluate(() => window.fog.g.target?.id !== 1))
        await key("z");
      assert.equal(await page.evaluate(() => window.fog.g.target?.id), 1);
    }
    await target();
    await key("r");
    await key("r");
    await key("f");
    await key("r");
    await key("f");
    await target();
    await key("g");
    await page.keyboard.up("c");
    assert.equal(await page.evaluate(() => window.fog.g.discovered.size), 1);
    await key("q");
    if (campaign) await chapter(3);
    await visit("住所");
    await key("e");
    await button("建立安全據點");
    await key("Escape");
    await key("k");
    await button("返回據點");
    await key("k");
    if (campaign) {
      await visit(blocks.find((b) => b.q === 3 && b.house).id);
      await key("b");
      await visit("停車場");
      await key("b");
      await investigate(3);
    }
    await visit("五金行");
    await key("l");
    await visit("住所");
    await key("e");
    if (fieldwork) {
      await page
        .getByRole("button", { name: /搬櫃子抵住門/ })
        .click({ timeout: 4000 });
      await page.locator("summary").filter({ hasText: "據點設施" }).click();
      await button("建造 雙向電台");
      await button("廣播營地暗號");
    }
    await button("升級接收器");
    if (!trace) await button("製作共振彈");
    await key("Escape");
    if (campaign) {
      await chapter(4, true);
      if (fieldwork)
        assert(
          await page.evaluate(
            () =>
              window.fog.g.refuge.state.alerted &&
              window.fog.g.trip.has("side-post"),
          ),
        );
      for (const site of ["工廠", "寵物店", "廢屋"]) {
        await visit(site);
        await key("r");
        await key("b");
      }
      await visit("住所");
      await key("e");
      await button("製作偵測器");
      await button("用鹽晶校準");
      await key("Escape");
      await investigate(4);
      await visit("廢屋");
      await key("b");
      assert(await page.evaluate(() => window.fog.g.trip.book.below));
      await walk(0, 3);
      await page.screenshot({ path: prefix + "basement.jpg" });
      await key("b");
      await key("q");
    } else
      for (const k of trace
        ? ["寵物店", "超市", "停車場"]
        : ["公園", "廢屋", "工廠"]) {
        await visit(k);
        await key("r");
        await key("l");
      }
    await visit(haunt);
    if (await page.evaluate(() => window.fog.g.pets[1].z > 0.7))
      await walk(0, -1.5);
    await page.waitForFunction(
      () => {
        const g = window.fog.g,
          a = g.pets[1];
        return (
          Math.hypot(a.x - g.p.x, a.z - g.p.z) < 5.5 &&
          g.clear(g.p, a) &&
          Math.cos(Math.atan2(a.x - g.p.x, a.z - g.p.z) - g.p.yaw) > 0.62
        );
      },
      null,
      { timeout: 4000 },
    );
    if (trace) {
      await key("r");
      assert(
        await page.evaluate(
          () =>
            window.fog.g.story.relay.traced && window.fog.g.story.kills === 0,
        ),
      );
    } else {
      await key("x");
      await page.waitForFunction(
        () => window.fog.g.story.cool <= window.fog.g.time,
      );
      await key("x");
      assert(await page.evaluate(() => window.fog.g.story.kills > 0));
    }
    if (campaign) await chapter(5);
  }
  if (survey) {
    assert.equal(await page.evaluate(() => window.fog.g.trip.chapter), 5);
    const { surveyCases, reunion } = await import("./survey-cases.mjs");
    const tour = { page, prefix, button, visit, key, walk, blocks, info };
    await surveyCases(tour);
    if (process.argv.includes("--reunion")) await reunion(tour);
  }
  await visit("倉庫");
  if (survey)
    assert(
      await page.evaluate(() => window.fog.g.blocks.every((b) => b.visited)),
    );
  if (campaign) await investigate(5);
  await key("e");
  await page
    .getByRole("heading", { name: "發射機" })
    .waitFor({ timeout: 5000 });
  const evidence = await page.locator("article").innerText();
  await button(evidence.includes("日出") ? "清晨" : "深夜");
  await button(evidence.includes("頂樓") ? "屋頂" : "地下");
  await button(evidence.includes("紅色") ? "白線" : "紅線");
  await page.screenshot({ path: prefix + "relay.jpg" });
  const rescued = await page.evaluate(() => window.fog.g.pets[0].name);
  await button("切斷訊號");
  if (campaign) {
    await button(trace ? "保留原聲，反向送回" : "引導居民登船");
    dates.push((Date.now() - strike) / 1000);
    console.log(
      resume ? "RESUME_SECONDS" : "WALL_SECONDS",
      JSON.stringify(dates),
    );
  }
  await page
    .getByRole("heading", {
      name: campaign ? (trace ? "第零號錄音" : "最後一班渡輪") : "天亮以前",
    })
    .waitFor({ timeout: 5000 });
  const ending = await page.locator("article").innerText();
  console.log(ending);
  if (campaign) assert.match(ending, trace ? /阿禾帶著/ : /阿禾始終/);
  else assert.match(ending, trace ? /錄下的叫聲/ : /最後一道脈衝/);
  assert(ending.includes(rescued));
  await page.waitForFunction(() => !Reflect.has(window, "fog"), null, {
    timeout: 5000,
  });
  assert.match(
    ending,
    trace ? /安置 1\s+擊退 0\s+回音 3 \/ 3/ : /安置 1\s+擊退 1\s+回音 3 \/ 3/,
  );
  if (survey) {
    await page.getByText(/旅程手記/).click();
    assert.match(
      await page.locator("article").innerText(),
      /街坊委託\s*12 \/ 12/,
    );
  }
  await page.screenshot({ path: prefix + "walk.jpg" });
  if (campaign && process.argv.includes("--replay")) {
    await page.reload();
    await page.getByText("繼續遊戲").click();
    await page.locator(".hud").waitFor();
    assert.equal(
      await page.evaluate(() => window.fog.g.trip.endings.length),
      1,
    );
    await key("e");
    await button("切斷訊號");
    await button("留下來守住住所");
    await page.getByRole("heading", { name: "燈還亮著" }).waitFor();
    await page.getByText(/旅程手記/).click();
    assert.match(await page.locator("article").innerText(), /結局 2 \/ 3/);
    await page.screenshot({ path: prefix + "stay.jpg" });
    await page.reload();
    await page.getByText("繼續遊戲").click();
    await page.locator(".hud").waitFor();
    assert.equal(
      await page.evaluate(() => window.fog.g.trip.endings.length),
      2,
    );
    console.log(
      "Reloaded at transmitter, chose to stay and reloaded both entries",
    );
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(
    await info().catch(() => null),
    errors,
    await page
      .evaluate(() =>
        window.fog?.g.near.map((a) => [
          a.id,
          a.x,
          a.z,
          a.name,
          a.goal,
          a.stage,
        ]),
      )
      .catch(() => null),
  );
  await page.screenshot({ path: prefix + "stuck.jpg" });
  throw e;
} finally {
  await browser.close();
}
