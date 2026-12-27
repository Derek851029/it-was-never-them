import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { decode } from "../packages/simulation/archive";
import { restore, snapshot } from "../packages/simulation/snapshot";

test("old tasks, primary progress and safe points settle independently and only once", () => {
  const g = new Game(77);
  g.trip.begin(g);
  g.travel(g.blocks[8]);
  g.p.hunger = 64;
  g.pack.buy(g.shops[8], 0);
  g.key("b");
  g.key("b");
  expect(g.pack.cash).toBe(428);
  const legacy = () => {
    const d = snapshot(g);
    const log = d.book.log.map(({ id, chapter, at, text }) => ({
      id,
      chapter,
      at,
      text,
    }));
    return {
      ...d,
      pack: { ...d.pack, cash: 408 },
      book: { ...d.book, backPay: undefined, log },
    };
  };
  const checkpoint = legacy();
  g.travel(g.trip.address(g, "寄養戶"));
  g.key("b");
  g.fed.add(0);
  g.pets[0].command = "wait";
  g.trip.record(g, "side-post-0", "退件箱");
  g.trip.record(g, "side-post", "結案");
  g.trip.record(g, "proof-1", "調查完成");
  g.trip.record(g, "omen-storm", "雨");
  g.travel(g.blocks[0]);
  const old = JSON.stringify({
    version: 2,
    savedAt: 42,
    state: legacy(),
    checkpoint,
  });
  const updated = decode(old);
  expect(updated.checkpoint!.pack.cash).toBe(428);
  expect(updated.checkpoint!.p.hunger).toBe(64);
  expect(updated.state.pack.cash).toBe(408 + 4 * 20 + 2 * 40);
  expect(updated.state.book.backPay).toBe(160);
  const find = (id: string) => updated.state.book.log.find((e) => e.id === id)!;
  expect(find("bell").place).toBe(g.trip.address(g, "寄養戶").name);
  expect(find("side-post-0").place).toBe(g.streets.location(g, 0).name);
  expect(find("side-post").place).toBe(g.streets.location(g, 7).name);
  expect(find("proof-1").place).toBeUndefined();
  expect(find("omen-storm").reward).toBe(0);
  expect(find("feed")).toMatchObject({ recovered: true, reward: 20 });
  expect(decode(JSON.stringify(updated))).toEqual(updated);
  const loaded = restore(updated.state);
  loaded.pack.buy(loaded.shops[8], 0);
  loaded.trip.complete(loaded, "recruit");
  expect(restore(snapshot(loaded)).pack.cash).toBe(556);
  expect(new Game(77).pack.cash).toBe(420);
});

test("short stories recover pre-journal accomplishments and cannot farm repeat meals or samples", () => {
  const g = new Game(42);
  g.pack.bag[0] = 2;
  g.key("g");
  expect(g.pack.cash).toBe(420);
  g.key("r");
  g.key("g");
  expect(g.story.objective(g).title).toBe("追查回音");
  expect(g.pack.cash).toBe(440);
  for (let i = 0; i < 135; i++) g.step(1 / 60);
  g.key("g");
  expect(g.pets[0].meals).toBe(2);
  g.story.level = 2;
  g.travel(g.trip.address(g, "寵物店"));
  g.key("r");
  g.travel();
  Object.assign(g.p, g.trip.address(g, "公園").door);
  g.key("r");
  expect(g.pack.cash).toBe(460);
  const d = snapshot(g);
  const old = {
    version: 1,
    savedAt: 1,
    world: { ...d, book: undefined, pack: { ...d.pack, cash: 0 } },
  };
  const copy = restore(decode(JSON.stringify(old)).state);
  expect(copy.pack.cash).toBe(100); // feed, recruit, base, upgrade and one sample
  expect(copy.trip.book.log.find((e) => e.id === "sample-0")?.place).toBe(
    "青田里寵物店",
  );
  copy.key("r");
  expect(restore(snapshot(copy)).pack.cash).toBe(100);
});

test("every home can have supplies or be empty across seeds, without advancing world RNG", () => {
  const counts = new Map<string, Set<boolean>>();
  for (let seed = 0; seed < 28; seed++) {
    const g = new Game(seed);
    if (seed % 2) g.trip.begin(g);
    const rng = g.r.state();
    const initial = g.pack.bag.slice();
    for (const b of g.blocks.filter((b) => b.house || b.kind === "住所")) {
      const key = "cache-" + b.id;
      g.travel();
      Object.assign(g.p, b.door);
      g.key("l");
      expect(g.trip.has(key)).toBe(false);
      g.key("e");
      expect(g.story.canLoot(g)).toBe(true);
      expect(g.hint).toContain("L 搜集");
      const w = g.pack.weight;
      g.key("l");
      const found = g.pack.weight > w;
      const outcomes = counts.get(b.name) ?? new Set<boolean>();
      outcomes.add(found);
      counts.set(b.name, outcomes);
      expect(g.trip.book.log.at(-1)).toMatchObject({
        id: key,
        place: b.name,
        reward: 0,
      });
      expect(g.story.canLoot(g)).toBe(false);
      expect(g.hint).not.toContain("L 搜集");
      const bag = g.pack.bag.slice();
      g.key("l");
      expect(g.pack.bag).toEqual(bag);
      expect(g.pack.cash).toBe(420);
      g.pack.bag = initial.slice();
    }
    expect(g.r.state()).toBe(rng);
  }
  for (const [address, outcomes] of counts)
    expect(outcomes.size, address).toBe(2);
});

test("full packs leave a cache intact; empty and claimed homes survive a day change and reload", () => {
  for (const long of [true, false]) {
    const g = new Game(42);
    if (long) g.trip.begin(g);
    g.travel(g.blocks[0]);
    g.pack.add(9, 13);
    g.pack.add(5);
    g.pack.add(7, 2);
    expect(g.pack.weight).toBeCloseTo(14);
    g.key("l");
    expect(g.message).toContain("背包已滿");
    expect(g.trip.has("cache-0")).toBe(false);
    const loaded = restore(snapshot(g));
    loaded.pack.take(9, 13);
    loaded.time += 1600;
    loaded.key("l");
    expect(loaded.message).toContain("找到");
    const copy = restore(snapshot(loaded));
    copy.key("l");
    expect(copy.pack.bag).toEqual(loaded.pack.bag);
    const empty = new Game(77);
    if (long) empty.trip.begin(empty);
    empty.travel(empty.blocks[5]);
    empty.key("l");
    expect(empty.message).toContain("沒有可用");
    const next = restore(snapshot(empty));
    next.time += 1600;
    next.key("l");
    expect(next.message).toContain("已搜過");
    expect(next.pack.weight).toBe(new Game(77).pack.weight);
  }
});
