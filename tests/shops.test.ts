import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { snapshot, restore } from "../packages/simulation/snapshot";
import { shelves } from "../packages/content";
import { shops } from "../packages/world";

const reload = (g: Game) => restore(JSON.parse(JSON.stringify(snapshot(g))));
test("both deliveries follow displayed minutes at every day speed and never repeat on reload", () => {
  for (const day of [8, 24, 60]) {
    const g = new Game(77);
    g.config.day = day;
    g.time = 10 * day - 1 / 60;
    const stores = g.blocks.filter((b) => b.store);
    for (const b of stores) g.shops[b.id].fill(0);
    expect(g.clock).toBe("17:59");
    g.travel(g.blocks[8]);
    g.key("e");
    expect(g.delivery).toContain("18:00");
    expect(g.delivery).toContain("1 分");
    g.step(5);
    expect(g.goods[0]).toBe(0);
    g.key("escape");
    const s = reload(g);
    s.step(1 / 60);
    expect(s.clock).toBe("18:00");
    expect(s.delivery).toContain("06:00");
    for (const b of stores) {
      const ids = shelves[shops.indexOf(b.kind)];
      s.shops[b.id].forEach((n, id) => {
        if (!ids.includes(id)) expect(n).toBe(0);
        else {
          expect(n).toBeGreaterThanOrEqual(
            [0, 3, 5, 6, 8].includes(id) ? 4 : 3,
          );
          expect(n).toBeLessThanOrEqual(5);
        }
      });
    }
    s.key("e");
    s.purchase(0);
    s.key("escape");
    const next = reload(s);
    next.step(1 / 60);
    expect(next.shops).toEqual(s.shops);
    next.time = 40 * day - 1 / 60;
    expect(next.clock).toBe("05:59");
    next.step(1 / 60);
    expect(next.clock).toBe("06:00");
    expect(next.date).toBe(2);
    for (const b of stores)
      for (const id of shelves[shops.indexOf(b.kind)]) {
        const n = next.shops[b.id][id];
        expect(n).toBeGreaterThanOrEqual([0, 3, 5, 6, 8].includes(id) ? 12 : 8);
        expect(n).toBeLessThanOrEqual(15);
      }
    const before = [...next.goods];
    next.time = 70 * day - 1 / 60;
    next.step(1 / 60);
    const extra = next.goods[0] - before[0];
    expect(extra).toBeGreaterThanOrEqual(4);
    expect(extra).toBeLessThanOrEqual(5);
  }
});

test("changing the day length preserves the clock, countdown and legacy inventory", () => {
  const g = new Game(4);
  g.time = 180;
  g.shops[8][5] = 0;
  const legacy = snapshot(g);
  Reflect.deleteProperty(legacy, "minuteOffset");
  const s = restore(legacy);
  expect(s.clock).toBe("17:00");
  expect(s.shops).toEqual(g.shops);
  s.setDayLength(8);
  const copy = reload(s);
  expect(copy.clock).toBe("17:00");
  expect(copy.delivery).toContain("1 小時");
  for (let i = 0; i < 1200; i++) copy.step(1 / 60);
  expect(copy.clock).toBe("18:00");
  expect(copy.shops[8][5]).toBeGreaterThanOrEqual(4);
});

test("evacuation freezes trade and deliveries, all four stores become renewable on independent saved timers", () => {
  for (const kind of shops) {
    const g = new Game(4);
    const b = g.blocks.find((b) => b.kind === kind)!;
    g.travel(b);
    g.discovered.add(1);
    if (kind !== "五金行") expect(g.story.canLoot(g)).toBe(false);
    g.evacuated = true;
    g.time = 239.99;
    const stock = [...g.goods];
    g.step(1 / 60);
    expect(g.goods).toEqual(stock);
    g.key("e");
    expect(g.panel).toBe("");
    g.purchase(0);
    expect(g.message).toContain("撤離");
    expect(g.pack.cash).toBe(420);
    expect(g.delivery).toBe("");
    expect(g.story.canLoot(g)).toBe(true);
    if (kind === "便利店") g.story.collected.set(b.id, Infinity);
    g.key("l");
    const weight = g.pack.weight;
    expect(weight).toBeGreaterThan(0.3);
    const s = reload(g);
    s.key("l");
    expect(s.pack.weight).toBe(weight);
    expect(s.message).toContain("秒");
    s.time += 180;
    s.key("l");
    expect(s.pack.weight).toBeGreaterThan(weight);
    expect(s.goods).toEqual(stock);
  }
});

test("shopping reports the specific rejection and never charges a failed order", () => {
  const g = new Game(77);
  g.travel(g.blocks[8]);
  g.key("e");
  const reject = (id: number, n: number, message: string) => {
    const before = [g.pack.cash, ...g.goods, ...g.pack.bag];
    g.purchase(id, n);
    expect(g.message).toContain(message);
    expect([g.pack.cash, ...g.goods, ...g.pack.bag]).toEqual(before);
  };
  reject(0, 0, "數量");
  reject(0, 11, "庫存不足");
  reject(11, 1, "未販售");
  g.goods[0] = 0;
  reject(0, 1, "售罄");
  g.pack.cash = 0;
  reject(1, 1, "餘額不足");
  g.pack.cash = 420;
  g.pack.add(5, 27);
  reject(1, 1, "負重");
  g.pack.bag.fill(1);
  g.pack.bag[1] = g.pack.bag[2] = 0;
  reject(1, 1, "欄位");
  g.panel = "";
  g.time = 480;
  g.key("e");
  expect(g.message).toContain("營業時間");
});

test("emergency receiver salvage and its countdown agree after evacuation", () => {
  const g = new Game(77);
  g.discovered.add(1);
  g.story.level = 1;
  g.evacuated = true;
  g.travel(g.blocks.find((b) => b.kind === "五金行"));
  g.key("l");
  expect(g.shopStatus).toContain("180 秒");
  g.pack.take(10, 2);
  expect(g.shopStatus).toContain("可搜集物資");
  g.key("l");
  expect(g.pack.bag[10]).toBe(1);
  expect(g.shopStatus).toContain("180 秒");
});
