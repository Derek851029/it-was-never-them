import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { restore, snapshot } from "../packages/simulation/snapshot";
import { beds } from "../packages/simulation/team";
import { spread } from "../packages/simulation/outbreak";
function home() {
  const g = new Game(17);
  g.trip.begin(g);
  g.story.level = 2;
  Object.assign(g.pets[0], { command: "home", room: 0, x: 0, z: 0 });
  g.travel(g.blocks[0]);
  g.key("e");
  g.pack.add(9);
  return g;
}
test("construction pays from storage once. Grade three delivery, medicine and ammunition are real inventory", () => {
  const g = home(),
    r = g.refuge;
  r.build(g, "bench");
  expect(r.signature).toBe(0);
  g.story.storage[10] = 4;
  g.pack.add(10);
  g.pack.add(5);
  for (const k of ["bench", "bench", "beds", "wall"] as const) r.build(g, k);
  expect(g.story.storage[10]).toBe(1);
  expect(beds(g)).toBe(5);
  r.craft(g);
  r.build(g, "clinic");
  expect(r.grade(g)).toBe(3);
  expect(g.story.storage[8]).toBe(0);
  expect(g.pack.bag[10]).toBe(1);
  g.story.base(g, "製作");
  expect(g.pack.bag[11]).toBe(3);
  r.supplies(g);
  r.supplies(g);
  expect(g.story.storage[6]).toBe(1);
  const next = restore(snapshot(g));
  expect(next.refuge.state).toEqual(r.state);
  next.key("e");
  next.refuge.supplies(next);
  expect(next.story.storage[6]).toBe(1);
  next.pets[0].hp = 50;
  next.refuge.tend(next);
  expect(next.pets[0].hp).toBeGreaterThan(50);
});
test("damage is applied once per event and a bare shelter has a fallback", () => {
  for (const protectedHouse of [false, true]) {
    const g = home(),
      r = g.refuge;
    if (protectedHouse) {
      g.pack.add(10);
      g.pack.add(7);
      r.build(g, "wall");
      r.build(g, "lamp");
    }
    g.trip.record(g, "camp", "營地");
    r.arrive(g);
    r.arrive(g);
    expect(g.pets[0].hp).toBe(protectedHouse ? 100 : 92);
    r.resolve(g);
    expect(r.state.crisis).toBe("");
    g.trip.record(g, "origin", "泵房");
    r.arrive(g);
    expect(g.pack.charge).toBe(protectedHouse ? 100 : 15);
    r.resolve(g);
    expect(g.pack.charge).toBeGreaterThan(15);
    const copy = restore(snapshot(g));
    copy.refuge.arrive(copy);
    expect(copy.refuge.state.incidents).toEqual(["拍門", "斷電"]);
  }
});
test("isolation stops new exposure, not an ongoing incubation", () => {
  const g = home(),
    a = g.pets[2],
    m = g.pets[1];
  g.pack.add(10);
  g.refuge.build(g, "scanner");
  expect(g.refuge.has("scanner")).toBe(false);
  g.trip.book.receiver = 2;
  g.refuge.build(g, "scanner");
  Object.assign(a, { room: 0, x: 0, z: 1 });
  Object.assign(m, { room: 0, x: 0, z: 0 });
  g.discovered.add(1);
  spread(g);
  expect(a.exposure).toBe(0);
  a.stage = "Incubating";
  a.next = 0;
  spread(g);
  expect(a.stage).toBe("Symptomatic");
});
test("spending the last metal on a bed cannot strand the relay", () => {
  const g = home();
  g.story.level = 1;
  g.discovered.add(1);
  g.pack.add(10);
  g.refuge.build(g, "beds");
  expect(g.pack.bag[10]).toBe(0);
  g.panel = "";
  const shop = g.trip.address(g, "五金行");
  g.story.collected.set(shop.id, g.time + 180);
  g.travel(shop);
  g.key("l");
  expect(g.pack.bag[10]).toBe(1);
  g.travel(g.blocks[0]);
  g.story.base(g, "升級");
  expect(g.story.level).toBe(2);
});
