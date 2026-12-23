import { expect, test } from "vitest";
import { generate, canWalk, shops, visible } from "../packages/world";
test("all doors connected to main streets and safe interior spawn", () => {
  for (let seed = 0; seed < 60; seed++) {
    const blocks = generate(seed);
    expect(blocks).toEqual(generate(seed));
    expect(blocks).not.toEqual(generate(seed + 1));
    expect(blocks.filter((b) => b.house).length).toBeGreaterThanOrEqual(10);
    for (const name of [...shops, "住所", "倉庫", "公園"])
      expect(blocks.some((b) => b.kind === name)).toBe(true);
    for (const b of blocks) {
      expect(canWalk({ x: 0, z: -4 }, blocks, b)).toBe(true);
      for (let x = 0; x <= Math.abs(b.x); x++)
        if (!canWalk({ x: x * Math.sign(b.x), z: b.door.z }, blocks))
          throw Error(b.name);
    }
    expect(visible({ x: 40, z: 40 }, blocks)).not.toContain(blocks[0]);
  }
});
import { Game } from "../packages/simulation";
test("wall, daylight and pause", () => {
  const g = new Game(1);
  Object.assign(g.p, g.blocks[8].door, { yaw: 0 });
  g.keys.add("w");
  for (let i = 0; i < 180; i++) g.step(1 / 60);
  expect(g.p.z).toBeLessThan(5);
  expect(g.hour).toBeGreaterThan(9);
  g.key("m");
  const time = g.time;
  g.step(1);
  expect(g.time).toBe(time);
  g.key("m");
  g.key("e");
  expect(g.room).toBe(g.blocks[8]);
  g.key("q");
  expect(g.blocks[8].visited).toBe(true);
});
