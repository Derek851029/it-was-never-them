import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { Pack } from "../packages/gameplay";
test("atomic purchase", () => {
  const b = new Pack(),
    stock = [1];
  b.cash = 0;
  b.buy(stock, 0);
  expect(stock[0]).toBe(1);
  b.cash = 100;
  b.buy(stock, 0);
  b.buy(stock, 0);
  expect(b.cash).toBe(88);
  expect(b.bag[0]).toBe(1);
  b.bag[6] = 70;
  expect(b.add(1)).toBe(false);
});
test("correct feeding only once and persistence", () => {
  const g = new Game(42),
    a = g.pets[0];
  g.pack.bag[0] = 2;
  g.key("g");
  expect(a.trust).toBe(0);
  g.key("r");
  g.key("4");
  g.key("g");
  expect(a.trust).toBe(0);
  g.key("1");
  g.key("g");
  g.key("g");
  expect(a.trust).toBeGreaterThan(0);
  expect(g.pack.bag[0]).toBe(1);
  g.travel(g.blocks[8]);
  g.travel();
  expect(g.pets[0]).toBe(a);
  expect(new Game(42).pets[0].trust).toBe(0);
});
test("resident alert and calm behavior", () => {
  const g = new Game(42);
  g.travel(g.blocks.find((b) => b.house));
  const n = g.resident!;
  n.alert = 99.9;
  n.eyes = Math.PI;
  g.p.z = 1.6;
  for (let i = 0; i < 7; i++) g.step(1 / 60);
  expect(g.room).toBeUndefined();
  expect(n.relation).toBe(-1);
});
test("recovery when broke, selection and instant travel reset", () => {
  const g = new Game(7);
  g.pack.cash = 0;
  Object.assign(g.p, g.blocks.find((b) => b.kind === "公園")!.door);
  g.key("l");
  g.key("l");
  expect(g.pack.bag[0]).toBe(2);
  g.travel(g.blocks[g.pets[1].room]);
  const first = g.target;
  g.key("z");
  expect(g.target).not.toBe(first);
  g.travel();
  expect(g.focus).toBe(-1);
});
test("a neighbor has one location, reacts to weather and remembers dialogue", () => {
  const g = new Game(4),
    n = g.people.find((n) => n.id % 4 === 3)!;
  const b = g.blocks[n.id];
  Object.assign(g.p, { x: b.x, z: b.door.z - b.dir * 3.5 });
  const person = g.visiblePeople.find((person) => person.n === n)!;
  g.p.x = person.x;
  g.key("e");
  expect(n.relation).toBe(1);
  g.travel(b);
  for (let i = 0; i < 6; i++) g.step(1 / 60);
  expect(g.visiblePeople).toHaveLength(0);
  g.weather = "雨";
  for (let i = 0; i < 6; i++) g.step(1 / 60);
  expect(g.visiblePeople[0].n).toBe(n);
  g.travel();
  g.evacuated = true;
  expect(g.visiblePeople).toHaveLength(0);
});
