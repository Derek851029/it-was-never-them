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

test("entering a shop interrupts the bite and hunters walk off while hidden, even after a save", () => {
  const g = new Game(77);
  const door = g.blocks[8].door;
  Object.assign(g.p, door);
  const m = g.pets[3];
  Object.assign(m, {
    room: -1,
    stage: "Transformed",
    x: door.x,
    z: door.z - 1,
    anchor: { ...door },
  });
  hunt(g, m);
  expect(m.hit).toBeGreaterThan(0);
  g.key("e");
  expect(m.hit).toBe(0);
  for (let i = 0; i < 120; i++) g.step(1 / 60);
  expect(distance(m, door)).toBeCloseTo(1);
  const s = restore(snapshot(g));
  const a = s.pets[3];
  for (let i = 0; i < 540; i++) {
    s.step(1 / 60);
    expect(s.freeAt(a, -1)).toBe(true);
  }
  expect(distance(a, door)).toBeGreaterThan(8);
  expect(s.p.hp).toBe(100);
  s.key("q");
  s.p.noise = 6;
  hunt(s, a);
  expect(a.goal).toBe("撤退");
  expect(a.search).toBe(0);
  a.yaw = Math.atan2(s.p.x - a.x, s.p.z - a.z);
  hunt(s, a);
  expect(a.goal).toBe("追獵");
});

test("an indoor hunter clears the entry while the player is on the street", () => {
  const g = new Game(77);
  const a = g.pets[1],
    b = g.blocks[a.room];
  g.travel(b);
  const entry = { x: g.p.x, z: g.p.z };
  Object.assign(a, { stage: "Transformed", x: 0, z: -3, anchor: { ...entry } });
  hunt(g, a);
  g.key("q");
  for (let i = 0; i < 480; i++) g.step(1 / 60);
  expect(distance(a, entry)).toBeGreaterThan(5);
  expect(g.freeAt(a, b.id)).toBe(true);
  g.key("e");
  hunt(g, a);
  expect(a.hit).toBe(0);
  expect(a.goal).toBe("撤退");
});

test("a retreating hunter needs a line of sight in front, even if the player sprints with a lamp", () => {
  const g = new Game(77),
    a = g.pets[3],
    b = g.blocks[8];
  Object.assign(g.p, b.door);
  Object.assign(a, {
    room: -1,
    stage: "Transformed",
    x: b.x,
    z: b.door.z - 1,
    yaw: 0,
  });
  g.key("e");
  for (let i = 0; i < 600; i++) g.step(1 / 60);
  g.key("q");
  Object.assign(g.p, { lamp: true, noise: 6, visibility: 1.45 });
  hunt(g, a);
  expect(a.goal).toBe("撤退");
  expect(a.search).toBe(0);
  a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
  hunt(g, a);
  expect(a.goal).toBe("追獵");
});
