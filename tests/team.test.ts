import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { restore, snapshot } from "../packages/simulation/snapshot";
import { care, alertRange, strength } from "../packages/simulation/team";
import { hunt } from "../packages/simulation/outbreak";
function setup() {
  const g = new Game(77);
  g.trip.begin(g);
  g.travel(g.blocks[8]);
  const a = g.pets[0];
  Object.assign(a, {
    x: 0,
    z: -3,
    room: 8,
    command: "follow",
    trust: 70,
    attachment: 70,
  });
  return g;
}
function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.step(1 / 60);
}
test("a search follows the animal over reload, pays once and costs energy", () => {
  const g = setup(),
    a = g.pets[0];
  a.breed = 8;
  g.story.command(g, a, "search");
  advance(g, 28);
  expect(a.z).toBeGreaterThan(-3);
  expect(g.trails).toEqual([]);
  const copy = restore(snapshot(g));
  advance(copy, 300);
  advance(g, 300);
  expect(snapshot(copy)).toEqual(snapshot(g));
  expect(g.trails).toEqual([8]);
  expect(g.pack.bag[7]).toBe(1);
  expect(a.energy).toBeLessThan(86);
  g.story.command(g, a, "search");
  advance(g, 120);
  expect(g.pack.bag[7]).toBe(1);
  expect(a.command).toBe("follow");
  expect(g.trip.has("trail0")).toBe(true);
});
test("danger can injure a sentry, care consumes one kit and surviving bonds persist", () => {
  const g = setup(),
    a = g.pets[0],
    enemy = g.pets[1];
  g.story.command(g, a, "guard");
  g.time = 2;
  Object.assign(enemy, {
    room: 8,
    x: 0,
    z: -2.6,
    stage: "Transformed",
    hit: 2,
  });
  hunt(g, enemy);
  expect(g.p.hp).toBeGreaterThan(58);
  expect(g.p.hp).toBeLessThan(100);
  expect(a.hp).toBeLessThan(100);
  expect(g.trip.has("guard0")).toBe(true);
  const injury = a.hp;
  g.key("k");
  care(g, a, 8);
  expect(a.hp).toBe(injury);
  g.pack.add(8, 2);
  care(g, a, 8);
  care(g, a, 8);
  expect(g.pack.bag[8]).toBe(1);
  expect(a.hp).toBe(100);
  expect(restore(snapshot(g)).pets[0].attachment).toBe(a.attachment);
  a.breed = 2;
  const block = strength(a);
  a.breed = 4;
  expect(strength(a)).toBeLessThan(block);
  const ear = alertRange(a);
  a.breed = 0;
  expect(alertRange(a)).toBeLessThan(ear);
});
test("waiting counts toward the party, beds are reserved in transit, pets eat from storage", () => {
  const g = setup(),
    a = g.pets[0],
    b = g.pets[2],
    c = g.pets[4];
  Object.assign(b, { room: 8, command: "wait" });
  g.travel(g.blocks[0]);
  g.story.level = 1;
  Object.assign(c, { room: 0, command: "home" });
  g.story.command(g, c, "follow");
  expect(c.command).toBe("home");
  g.story.command(g, a, "home");
  expect(a.command).toBe("returning");
  g.story.command(g, b, "home");
  expect(b.command).toBe("wait");
  Object.assign(c, { room: 0, hunger: 73 });
  g.story.storage[c.prefer] = 1;
  advance(g, 600);
  expect(g.story.storage[c.prefer]).toBe(0);
  expect(c.hunger).toBeLessThan(40);
});
test("full packs preserve search sites and walking out cancels the active route", () => {
  const g = setup(),
    a = g.pets[0];
  g.pack.add(0, 34);
  g.pack.add(3);
  g.story.command(g, a, "search");
  advance(g, 340);
  expect(g.trails).toEqual([]);
  g.pack.take(0, 32);
  g.story.command(g, a, "search");
  g.travel();
  advance(g, 12);
  expect(a.command).toBe("follow");
  expect(a.scout).toBe(-1);
  expect(g.trails).toEqual([]);
  advance(g, 300);
  expect(a.room).toBe(-1);
  g.story.command(g, a, "guard");
  g.travel(g.blocks[8]);
  advance(g, 550);
  expect(a.room).toBe(8);
  expect(a.command).toBe("guard");
});
