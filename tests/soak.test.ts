import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { canWalk, blocked } from "../packages/world";
import { approach } from "../packages/ai";
import { distance, random } from "../packages/shared";
test("street spatial index agrees with exact narrow phase over 25000 positions", () => {
  const r = random(88),
    g = new Game(912);
  for (let i = 0; i < 25000; i++) {
    const p = { x: r() * 94 - 47, z: r() * 94 - 47 };
    const free = !g.blocks.some(
      (b) => b.props.some((o) => blocked(p, o)) || (!b.out && blocked(p, b)),
    );
    if (free !== canWalk(p, g.blocks)) throw Error(JSON.stringify(p));
  }
});
test("agent finds a portal around the apartment wall", () => {
  const g = new Game(55),
    room = g.blocks.find((b) => b.house)!;
  const p = { x: 0, z: 0 },
    dest = { x: Math.sign(room.objects[0].x) * 3, z: 0 };
  for (let i = 0; i < 180; i++) {
    approach(p, dest, 0.115, g.blocks, room);
    expect(canWalk(p, g.blocks, room)).toBe(true);
  }
  expect(distance(p, dest)).toBeLessThan(0.2);
});
test("one simulated hour without hard cutoff, interleaved pauses and meals", () => {
  const g = new Game(37);
  const counts = [g.blocks.length, g.pets.length, g.people.length];
  for (let minute = 0; minute < 60; minute++) {
    for (let i = 0; i < 3600; i++) g.step(1 / 60);
    g.key("escape");
    const tick = g.tick;
    g.step(1);
    expect(g.tick).toBe(tick);
    g.key("escape");
    if (g.p.hunger > 55) {
      g.pack.add(6);
      g.use(6);
    }
  }
  expect(g.time).toBeCloseTo(3600);
  expect(g.end).toBe("");
  expect([g.blocks.length, g.pets.length, g.people.length]).toEqual(counts);
  expect(new Set(g.pets.map((a) => a.id)).size).toBe(g.pets.length);
  expect(g.events.length).toBe(0);
});
