import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { distance } from "../packages/shared";
import { hunt, reveal, spread } from "../packages/simulation/outbreak";
import { calm } from "../packages/ai";
function advance(g: Game, s: number) {
  for (let i = 0; i < 60 * s; i++) g.step(1 / 60);
}
test("return follows the road and both doors, respects pause and physical arrival", () => {
  for (const seed of [1, 7, 9, 21, 55, 77, 541, 934]) {
    const g = new Game(seed),
      s = g.story,
      a = g.pets[0],
      b = g.blocks[31];
    s.level = 1;
    Object.assign(a, { command: "wait", room: b.id, x: 0, z: 2 });
    g.travel(b);
    s.command(g, a, "home");
    expect(a.command).toBe("returning");
    expect(a.room).toBe(b.id);
    g.key("escape");
    advance(g, 3);
    expect(a.z).toBe(2);
    g.key("escape");
    const journey = new Set<number>();
    for (let i = 0; i < 400 && a.command !== "home"; i++) {
      const old = { ...a };
      advance(g, 0.1);
      journey.add(a.room);
      if (old.room === a.room) expect(distance(a, old)).toBeLessThan(0.5);
      else if (old.room === b.id) expect(distance(a, b.door)).toBeLessThan(0.1);
      else expect(distance(old, g.blocks[0].door)).toBeLessThan(0.8);
      expect(
        g.freeAt(a, a.room),
        JSON.stringify({
          seed,
          i,
          x: a.x,
          z: a.z,
          room: a.room,
          breed: a.breed,
        }),
      ).toBeTruthy();
    }
    expect([...journey]).toEqual([b.id, -1, 0]);
    expect(a.command).toBe("home");
    expect(a.room).toBe(0);
  }
});
test("care and noise change goals, memory is retained offscreen", () => {
  const g = new Game(55),
    a = g.pets[0];
  g.pack.bag[0] = 3;
  g.key("r");
  g.key("g");
  advance(g, 2.3);
  expect(a.attachment).toBeGreaterThan(0);
  g.p.x = 2;
  advance(g, 0.4);
  expect(a.goal).toBe("Follow");
  g.travel(g.blocks[0]);
  advance(g, 2);
  g.travel();
  expect(a.memory).toContain("餵食");
  const n = g.people[0],
    room = g.blocks[n.id],
    pet = g.pets[2];
  pet.thirst = 99;
  Object.assign(g.p, { x: 0, z: -5.5, noise: 0 });
  for (let j = 0; j < 18; j++)
    calm(pet, n, g.p, 50 + j * 0.1, false, g.blocks, room);
  expect(pet.thirst).toBeLessThan(99);
  pet.fear = 70;
  calm(pet, n, g.p, 53, false, g.blocks, room);
  expect(pet.goal).toBe("Fear");
});
test("a companion warns in advance, does not pursue through a wall or teleport while recalled", () => {
  const g = new Game(11),
    a = g.pets[0],
    m = g.pets[1];
  g.travel(g.blocks[m.room]);
  Object.assign(a, { room: g.local, x: 0, z: -3, command: "follow" });
  reveal(g, m);
  advance(g, 0.2);
  expect(a.goal).toBe("Bark");
  expect(a.memory).toContain("示警");
  g.story.level = 1;
  g.story.command(g, a, "home");
  advance(g, 0.2);
  const z = a.z;
  g.story.command(g, a, "wait");
  advance(g, 0.5);
  expect(a.z).toBe(z);
});
test("creatures can lose sight and hear only the last coarse sound", () => {
  const g = new Game(7),
    m = g.pets[1];
  const room = g.blocks[m.room];
  g.travel(room);
  const side = Math.sign(room.objects[0].x);
  Object.assign(m, {
    x: 0,
    z: 1,
    stage: "Transformed",
    yaw: (Math.PI / 2) * side,
  });
  Object.assign(g.p, { x: 3 * side, z: 1, noise: 0, lamp: true });
  hunt(g, m);
  expect(m.search).toBe(0);
  expect(m.hit).toBe(0);
  g.p.noise = 6;
  hunt(g, m);
  expect(m.goal).toBe("搜索");
  expect(m.last).not.toEqual({ x: g.p.x, z: g.p.z });
  const last = { ...m.last };
  g.p.z += 1;
  g.p.noise = 0;
  g.p.lamp = false;
  hunt(g, m);
  expect(m.last).toEqual(last);
  g.time += 10;
  hunt(g, m);
  expect(m.goal).toBe("撤退");
});
test("contact cannot bridge a partition, symptomatic rescue is interrupted by actual change", () => {
  const g = new Game(12),
    m = g.pets[1],
    a = g.pets[2],
    room = g.blocks[m.room];
  reveal(g, m);
  const side = Math.sign(room.objects[0].x);
  Object.assign(m, { x: 1.35 * side, z: 0.5 });
  Object.assign(a, { x: 2.65 * side, z: 0.5 });
  for (let t = 1; t < 15; t++) {
    g.time = t;
    spread(g);
  }
  expect(a.stage).toBe("Healthy");
  Object.assign(a, { x: 0, z: 0, command: "wait" });
  for (let t = 15; t < 130; t++) {
    g.time = t;
    spread(g);
  }
  expect(a.command).toBe("");
  expect(a.stage).toBe("Transformed");
  expect(
    g.contacts.some(
      (c) =>
        c.source === m.id &&
        c.id === a.id &&
        c.room === room.id &&
        c.at >= 15 &&
        c.distance <= 2.7,
    ),
  ).toBe(true);
});

test("followers cross doors on foot, including from offscreen, and reserve distinct beds", () => {
  const g = new Game(77),
    shop = g.blocks[8];
  g.story.level = 1;
  Object.assign(g.p, shop.door);
  const pack = [g.pets[0], g.pets[3], g.pets[6]];
  pack.forEach((a, i) =>
    Object.assign(a, {
      command: "follow",
      room: -1,
      x: i === 2 ? -21 : shop.x + i,
      z: 0,
      level: 0,
      stage: "Healthy",
      hp: 100,
    }),
  );
  g.key("e");
  expect(pack.map((a) => a.room)).toEqual([-1, -1, -1]);
  advance(g, 0.3);
  expect(pack[2].x).toBeGreaterThan(-21);
  expect(pack[2].x).toBeLessThan(-19);
  advance(g, 11);
  expect(pack.every((a) => a.room === shop.id && g.freeAt(a, a.room))).toBe(
    true,
  );
  const separate = () =>
    pack.every((a) => pack.every((b) => a === b || distance(a, b) > 0.58));
  expect(separate()).toBe(true);
  g.key("q");
  for (const a of pack) g.story.command(g, a, "home");
  advance(g, 18);
  expect(
    pack.every((a) => a.command === "home" && a.room === 0 && g.freeAt(a, 0)),
  ).toBe(true);
  expect(separate()).toBe(true);
});
