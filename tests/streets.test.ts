import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { errands } from "../packages/content/streets";
import { restore, snapshot } from "../packages/simulation/snapshot";
import { spread } from "../packages/simulation/outbreak";
function late(seed = 77) {
  const g = new Game(seed);
  g.trip.begin(g);
  g.trip.book.chapter = 5;
  g.trip.record(g, "camp", "營地");
  g.trip.book.receiver = 2;
  g.story.level = 2;
  g.refuge.state.installed.push("radio");
  return g;
}
test("every address and prerequisite chain can resolve on seeded layouts, rewards cannot repeat", () => {
  for (const seed of [0, 1, 17, 77, 80, 995, 0xffffffff]) {
    let g = late(seed);
    const addresses = Array.from({ length: 16 }, (_, i) =>
      g.streets.location(g, i),
    );
    expect(new Set(addresses).size).toBe(16);
    expect(g.streets.next(g).some((t) => t.q.needs)).toBe(false);
    for (const q of errands) {
      for (let i = 0; i < q.steps.length; i++) {
        const t = g.streets.current(g, q)!;
        expect(t.i).toBe(i);
        g.travel();
        Object.assign(g.p, t.b.door);
        g.key("e");
        if (t.action === "quiet") g.p.low = true;
        if (t.action === "lamp") g.p.lamp = true;
        if (t.action === "dark") g.p.lamp = false;
        if (t.action === "water") g.pack.add(5);
        if (t.action === "cat") g.fed.add(g.pets.at(-1)!.id);
        if (t.action === "drawer") g.p.z = 3;
        if (t.action === "scent") g.trails.push(t.b.id);
        if (t.action === "picture") {
          g.photograph();
          g.savePhoto(g.photoRequest!, "data:image/jpeg;base64,AAAA");
        }
        const cash = g.pack.cash;
        g.streets.inspect(g, q.id);
        expect(g.pack.cash).toBe(cash + (t.last ? 40 : 0));
        expect(g.trip.book.log.at(-1)?.place).toBe(t.b.name);
        expect(g.trip.has(t.key)).toBe(true);
      }
      expect(g.streets.complete(g, q)).toBe(true);
      const before = g.pack.weight;
      g.streets.inspect(g, q.id);
      expect(g.pack.weight).toBe(before);
      g = restore(snapshot(g));
      expect(g.streets.current(g, q)).toBeUndefined();
    }
    expect(g.streets.next(g)).toHaveLength(0);
  }
});
test("hidden space and cat encounter reject remote actions and missing conditions", () => {
  const g = new Game(42);
  g.trip.begin(g);
  g.streets.inspect(g, "whisker");
  expect(g.trip.book.log).toHaveLength(1);
  g.travel(g.blocks[9]);
  g.key("n");
  g.travel();
  Object.assign(g.p, g.trip.address(g, "公園").door);
  g.key("n");
  expect(g.trip.has("side-whisker-1")).toBe(false);
  const cat = g.pets.at(-1)!;
  expect(cat.breed).toBe(8);
  g.fed.add(cat.id);
  g.key("n");
  expect(cat.trust).toBe(32);
  g.key("n");
  expect(cat.trust).toBe(32);
  g.travel(g.streets.location(g, 2));
  g.key("n");
  g.travel(g.streets.location(g, 3));
  g.key("n");
  expect(g.trip.has("side-linen-1")).toBe(false);
  g.p.z = 3;
  g.key("n");
  expect(g.trip.has("side-linen-1")).toBe(true);
});
test("weather and district exposure respect actual contact and prior cases, not graphics quality", () => {
  const g = late();
  g.weather = "雨";
  g.streets.watch(g);
  g.streets.watch(g);
  expect(g.trip.book.log.filter((e) => e.id === "omen-storm")).toHaveLength(1);
  g.discovered.add(1);
  g.evacuated = true;
  const a = g.pets[2],
    m = g.pets[1];
  Object.assign(m, { room: -1, x: 2, z: 1 });
  Object.assign(a, { room: -1, x: 1, z: 1 });
  spread(g);
  expect(a.exposure).toBe(g.streets.pressure(g, 1));
  const risk = g.streets.pressure(g, 2);
  g.trip.record(g, "side-well", "封管");
  expect(g.streets.pressure(g, 2)).toBeLessThan(risk);
  g.travel(g.streets.location(g, 2));
  g.key("l");
  const w = g.pack.weight;
  const restored = restore(snapshot(g));
  restored.key("l");
  expect(restored.pack.weight).toEqual(w);
});
