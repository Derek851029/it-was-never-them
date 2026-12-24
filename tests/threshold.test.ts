import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { hunt } from "../packages/simulation/outbreak";
import { distance } from "../packages/shared";
import { snapshot, restore } from "../packages/simulation/snapshot";

function nearDoor() {
  const g = new Game(77);
  g.trip.begin(g);
  g.trip.book.chapter = 5;
  g.trip.book.receiver = 2;
  g.trip.book.decision = "silent";
  g.story.level = 2;
  const b = g.blocks[31];
  g.travel(b);
  g.p.hp = 58;
  for (const [i, a] of g.pets.slice(3, 5).entries()) {
    Object.assign(a, {
      stage: "Transformed",
      immune: false,
      room: -1,
      x: b.door.x - 2.6 + i * 0.001,
      z: b.door.z + 2.31,
      anchor: { ...b.door },
      source: 1,
    });
  }
  return g;
}
test("an upgraded detector warns about a pack outside the exit, distinct from an empty room", () => {
  const g = nearDoor();
  const s = restore(snapshot(g));
  expect(s.trip.reading(s)).toContain("門外");
  for (const a of s.pets.slice(3, 5)) a.hp = 0;
  expect(s.trip.reading(s)).not.toContain("門外");
});
test("two pursuers approaching the same exit take distinct, walkable positions", () => {
  const g = nearDoor();
  g.travel();
  g.p.lamp = true;
  for (let i = 0; i < 55; i++) g.step(1 / 60);
  expect(distance(g.pets[3], g.pets[4])).toBeGreaterThan(0.53);
  for (const a of g.pets.slice(3, 5)) expect(g.freeAt(a, -1)).toBe(true);
});
test("a second hunter finishing its lunge during wound feedback cannot hit twice, even across restore", () => {
  let g = nearDoor();
  g.travel();
  for (let i = 0; i < 12; i++) g.step(1 / 60);
  for (const a of g.pets.slice(3, 5)) {
    expect(g.freeAt(a, -1)).toBe(true);
    Object.assign(a, {
      x: g.p.x + (a.id === 3 ? -0.5 : 0.5),
      z: g.p.z + 0.6,
      hit: g.time,
    });
  }
  hunt(g, g.pets[3]);
  expect(g.p.hp).toBe(16);
  g = restore(snapshot(g));
  hunt(g, g.pets[4]);
  expect(g.p.hp).toBe(16);
  expect(g.pets[4].hit).toBe(0);
  for (let i = 0; i < 170; i++) g.step(1 / 60);
  expect(g.end).toBe("迷失霧港");
});
