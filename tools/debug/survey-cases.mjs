// A human-readable itinerary for seed 77. All world changes go through
// keyboard input or visible controls. Playwright's storageState captures
// the unmodified slot of this isolated browser to resume a long walk.
import assert from "node:assert/strict";
const titles = {
  whisker: "躲在樹下的孩子",
  linen: "一床乾被子",
  hour: "多出的一分鐘",
  vanish: "失蹤的夜班員",
  develop: "底片的背面",
  well: "街口的水井",
  nose: "嗅覺地圖",
  pass: "替沒有名字的人點名",
  silt: "潮線以下",
  lantern: "走在光照不到的地方",
  names: "沒有收件人的回信",
};
export async function surveyCases({
  page,
  prefix,
  button,
  visit,
  key,
  walk,
  blocks,
  info,
}) {
  const seen = (id) =>
    page.evaluate((id) => window.fog.g.trip.has("side-" + id), id);
  const reached = (i) =>
    page.evaluate((i) => window.fog.g.blocks[i].visited, i);
  const checkpoint = async () => {
    await key("Escape");
    await page
      .getByRole("heading", { name: "暫停" })
      .waitFor({ timeout: 4000 });
    await page.context().storageState({ path: prefix + "slot.json" });
    await key("Escape");
  };
  const order = async (name) => {
    await key("k");
    await button(name);
    await key("k");
  };
  const lamp = async (on) => {
    if ((await info()).p.lamp !== on) await key("f");
  };
  async function cat() {
    const fed = () =>
      page.evaluate(() => {
        const g = window.fog.g;
        return g.fed.has(g.pets.at(-1).id);
      });
    if (await fed()) return;
    await lamp(false);
    await page.keyboard.down("c");
    await key("4");
    try {
      // Follow the roaming cat on foot and distinguish it from the park dog.
      for (let n = 0; n < 18 && !(await fed()); n++) {
        const t = await page.evaluate(() => {
          const g = window.fog.g,
            a = g.pets.at(-1);
          if (g.choices.includes(a))
            return { near: true, target: g.target === a };
          const options = [];
          for (const r of [1.45, 2.2, 2.75])
            for (let i = 0; i < 16; i++) {
              const p = {
                x: a.x + Math.cos((i * Math.PI) / 8) * r,
                z: a.z + Math.sin((i * Math.PI) / 8) * r,
              };
              if (g.walkable(p.x, p.z) && g.clear(g.p, p) && g.clear(a, p))
                options.push(p);
            }
          return options.sort(
            (a, b) =>
              Math.hypot(a.x - g.p.x, a.z - g.p.z) -
              Math.hypot(b.x - g.p.x, b.z - g.p.z),
          )[0];
        });
        if (!t) {
          await page.waitForTimeout(250);
          continue;
        }
        if (!t.near) {
          await walk(t.x, t.z, 0.28);
          continue;
        }
        if (!t.target) {
          await key("z");
          continue;
        }
        await key("r");
        await page.waitForTimeout(260);
        await key("g");
      }
    } finally {
      await page.keyboard.up("c");
      await key("1");
    }
    assert(await fed(), "park cat refused the meal");
    await page.screenshot({ path: prefix + "cat.jpg" });
    await walk(blocks[3].x, blocks[3].door.z);
  }
  async function action(id, step, task) {
    if (await seen(id + "-" + step)) return;
    if (task === "cat") await cat();
    if (task === "drawer") await walk(0, 3);
    if (task === "photo") {
      await key("p");
      await page.waitForFunction(
        () => window.fog.g.photos.some((p) => p.room === window.fog.g.local),
        null,
        { timeout: 4000 },
      );
    }
    if (task === "scent") {
      await page.waitForFunction(
        () => window.fog.g.pets[0].room === window.fog.g.local,
        null,
        { timeout: 18000 },
      );
      await order("搜尋");
      await page.waitForFunction(
        () => window.fog.g.trails.includes(window.fog.g.local),
        null,
        { timeout: 12000 },
      );
      await order("返回據點");
    }
    await lamp(task === "light");
    if (task === "low") {
      await page.keyboard.down("c");
      await page.waitForFunction(() => window.fog.g.p.low, null, {
        timeout: 4000,
      });
    }
    await key("v");
    await page
      .locator("summary")
      .filter({ hasText: "街坊委託" })
      .click({ timeout: 4000 });
    await button("現場調查 · " + titles[id]);
    await key("v");
    if (task === "low") await page.keyboard.up("c");
    await lamp(false);
    assert(
      await seen(id + "-" + step),
      id + " " + step + " " + (await info()).hint,
    );
    if (await seen(id))
      console.log("closed", titles[id], Math.round((await info()).time));
  }
  async function go(i, ...steps) {
    const pending = [];
    for (const step of steps)
      if (!(await seen(step[0] + "-" + step[1]))) pending.push(step);
    if (!pending.length && (await reached(i))) return;
    const kit = await page.evaluate(() => {
      const g = window.fog.g;
      return {
        heal: g.p.hp <= 60 && g.pack.bag[8] > 0,
        rest:
          g.room &&
          g.safe &&
          g.p.stamina < 88 &&
          g.near.every((a) => !["Changing", "Transformed"].includes(a.stage)) &&
          g.pets.some(
            (a) =>
              a.room === -1 &&
              a.hp &&
              a.stage === "Transformed" &&
              Math.hypot(a.x - g.room.door.x, a.z - g.room.door.z) < 15,
          ),
      };
    });
    if (kit.heal) {
      await key("Tab");
      await page
        .locator(".supplies button")
        .filter({ hasText: "醫藥箱" })
        .click({ timeout: 4000 });
      await key("Tab");
      console.log("first aid", (await info()).health);
    }
    if (kit.rest) {
      console.log("recover stamina before sprinting out");
      await page.waitForFunction(() => window.fog.g.p.stamina >= 92, null, {
        timeout: 17500,
      });
    }
    await visit(i);
    for (const step of pending) await action(...step);
    if (i === 21 || i === 29) await key("l");
    await checkpoint();
  }
  await checkpoint();
  // Lost paperwork, the pump intake and the night worker.
  await go(17, ["develop", 0]);
  await go(18, ["well", 0]);
  await go(19);
  await go(22, ["linen", 0]);
  await go(21, ["well", 1]);
  await go(28, ["vanish", 0]);
  await go(29, ["vanish", 1, "low"], ["silt", 0]);
  await go(30, ["well", 2]);
  await go(31);
  await go(26, ["linen", 1, "drawer"]);
  await go(27);
  await go(10, ["hour", 0]);
  await go(9, ["whisker", 0]);
  await go(12, ["vanish", 2, "drawer"]);
  await go(4, ["develop", 1]);
  await go(13, ["develop", 2, "photo"]);
  await go(14);
  await go(15);
  await go(7, ["linen", 2]);
  await go(3, ["whisker", 1, "cat"], ["nose", 0]);
  await go(6, ["whisker", 2]);
  // The player has to recall the dog in person and accompany it to the address.
  await go(0, ["names", 0]);
  if (!(await seen("nose-1"))) {
    if ((await info()).room !== 0) await visit(0);
    await order("跟隨");
    await go(1, ["nose", 1, "scent"]);
  }
  await go(2, ["names", 1]);
  await go(20, ["vanish", 3]);
  await go(23, ["hour", 1]);
  await go(16, ["hour", 2, "light"]);
  await go(22, ["silt", 1]);
  await go(27, ["silt", 2]);
  await go(13, ["lantern", 0, "light"]);
  await go(28, ["lantern", 1, "low"]);
  await go(4, ["nose", 2], ["pass", 0]);
  await go(3, ["lantern", 2]);
  await go(16, ["pass", 1, "low"]);
  await go(0, ["pass", 2]);
  for (const id of ["post", ...Object.keys(titles)]) assert(await seen(id), id);
  if ((await info()).room !== 0) await visit(0);
  await key("e");
  await page
    .locator("summary")
    .filter({ hasText: "據點設施" })
    .click({ timeout: 4000 });
  for (const name of [
    "工作台",
    "照護區",
    "蓄電照明",
    "軟墊床位",
    "防風閘",
    "隔離感測器",
  ]) {
    const build = page.getByRole("button", {
      name: "建造 " + name,
      exact: true,
    });
    if (await build.count()) await build.click();
  }
  assert.equal(
    await page.evaluate(() => window.fog.g.refuge.state.installed.length),
    7,
  );
  await page.screenshot({ path: prefix + "facilities.jpg" });
  await key("Escape");
  await checkpoint();
  for (const b of blocks)
    if (b.kind !== "倉庫" && !(await reached(b.id))) await visit(b.id);
  await key("m");
  await page.screenshot({ path: prefix + "map.jpg" });
  await key("m");
  console.log(
    "All 12 cases, 7 installations and 31 sites before the warehouse",
  );
}

// An optional extra leg for the full survey. A player who keeps this dog
// does not have to hand it over to finish the story.
export async function reunion({
  page,
  prefix,
  button,
  visit,
  key,
  info,
  walk,
  blocks,
}) {
  const log = (id) => page.evaluate((id) => window.fog.g.trip.has(id), id);
  if (await log("family-22")) return;
  const radio = async () => {
    await key("v");
    await page.locator(".families summary").click({ timeout: 4000 });
  };
  if ((await info()).health <= 55) {
    await key("Tab");
    const med = page.locator(".supplies button").filter({ hasText: "醫藥箱" });
    for (
      let i = 0;
      i < 2 && (await med.count()) && (await info()).health < 90;
      i++
    )
      await med.click({ timeout: 4000 });
    await key("Tab");
  }
  if (!(await log("voice-22"))) {
    await visit(6);
    await page.waitForFunction(
      () => window.fog.g.target?.name === "琥珀",
      null,
      { timeout: 4500 },
    );
    await key("r");
    await page.keyboard.down("c");
    await page.waitForFunction(() => window.fog.g.p.low);
    await key("r");
    await page.keyboard.up("c");
    await key("f");
    await key("r");
    await key("f");
    await radio();
    await page
      .getByRole("button", { name: "接通家人的聲音 · 琥珀" })
      .scrollIntoViewIfNeeded({ timeout: 4000 });
    await page.screenshot({ path: prefix + "family-call.jpg" });
    await button("接通家人的聲音 · 琥珀");
    assert(await log("voice-22"));
    await key("v");
    await key("1");
    await key("g");
    await page.waitForFunction(() => window.fog.g.pets[22].trust >= 55, null, {
      timeout: 4000,
    });
    await key("t");
    assert.equal(
      await page.evaluate(() => window.fog.g.pets[22].command),
      "follow",
    );
  }
  // Let the animal finish eating before opening the door. Sprint the
  // exposed section together rather than leaving it behind with the pack.
  await page.waitForFunction(
    () => {
      const g = window.fog.g;
      return g.p.stamina >= 90 && g.pets[22].until <= g.time;
    },
    null,
    { timeout: 16000 },
  );
  // Approach from the back alley, out of sight of the pursuers on the main road.
  const alley = -35 + (blocks[7].w - blocks[6].w) / 4;
  await key("q");
  await walk(alley, blocks[6].door.z, 0.11);
  await walk(alley, 40);
  await walk(-10, 40);
  await walk(-10, 35.5);
  console.log("從後巷進入停車場", Math.round((await info()).time));
  await page.waitForFunction(
    () => window.fog.g.choices.includes(window.fog.g.pets[22]),
    null,
    { timeout: 25000 },
  );
  await radio();
  await button("交給家人 · 琥珀");
  await button("再陪我一會");
  assert(!(await log("family-22")));
  await button("交給家人 · 琥珀");
  await button("確定讓琥珀留下");
  assert(await log("family-22"));
  await page
    .locator(".dispatch")
    .filter({ hasText: "琥珀" })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: prefix + "family-camp.jpg" });
  await key("v");
  await key("Escape");
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".hud").waitFor();
  assert(await log("family-22"));
  assert(
    await page.evaluate(() => {
      const g = window.fog.g,
        a = g.pets[22];
      return (
        g.blocks[a.room].kind === "停車場" && !g.near.includes(a) && !a.command
      );
    }),
  );
  console.log("琥珀交給家人。重載後仍在營地。");
  await walk(-4, 35.5);
  await walk(-4, 21);
}
