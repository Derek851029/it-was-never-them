import { Game } from "../packages/simulation";
import { test, expect } from "vitest";
import { spread, reveal } from "../packages/simulation/outbreak";
export function advance(g: Game, t: number) {
  for (let i = 0; i < 60 * t; i++) g.step(1 / 60);
}
test("observation, reveal, timed hit and death", () => {
  const g = new Game(77);
  g.pack.bag[0] = 5;
  g.key("r");
  g.key("g");
  const a = g.pets.find((a) => a.level === 1)!;
  g.travel(g.blocks[a.room]);
  g.p.x = -1;
  g.key("r");
  g.key("r");
  g.key("f");
  g.key("r");
  g.key("f");
  g.key("g");
  expect(g.discovered.has(a.id)).toBe(true);
  expect(a.stage).toBe("Changing");
  advance(g, 3);
  expect(g.p.hp).toBe(100);
  advance(g, 15);
  expect(g.end).toBe("迷失霧港");
  expect(g.pets[a.id]).toBe(a);
});
test("offscreen contact has a source, immunity and ordered stages", () => {
  const g = new Game(1),
    source = g.pets[1],
    other = g.pets[2],
    safe = g.pets[0];
  reveal(g, source);
  Object.assign(safe, { room: source.room, x: source.x, z: source.z });
  for (let i = 0; i < 200; i++) {
    g.time++;
    spread(g);
  }
  expect(other.stage).toBe("Transformed");
  expect(safe.stage).toBe("Immune");
  const log = g.events.filter((e) => e.id === other.id);
  expect(log.every((e) => e.source === source.id)).toBe(true);
  expect(log.map((e) => e.stage)).toEqual([
    "Exposed",
    "Incubating",
    "Symptomatic",
    "Changing",
    "Transformed",
  ]);
  expect(
    g.pets
      .filter(
        (a) =>
          !a.level &&
          !a.immune &&
          a.room !== source.room &&
          !g.pets.some((b) => b.level && b.room === a.room),
      )
      .every((a) => a.stage === "Healthy"),
  ).toBe(true);
});
test("secondary cases leave via a distant door without moving the original", () => {
  const g = new Game(1),
    origin = g.pets[1],
    second = g.pets[2];
  reveal(g, origin);
  g.story.level = 1;
  Object.assign(g.p, { x: 40, z: -40 });
  for (let i = 0; i < 220; i++) {
    g.time++;
    spread(g);
  }
  expect(second.room).toBe(-1);
  expect(second.anchor).toEqual(g.blocks[origin.room].door);
  expect(
    g.pets.filter((a) => a.room === -1 && a.stage === "Transformed").length,
  ).toBeLessThanOrEqual(3);
  expect(g.broadcast.length).toBeGreaterThan(0);
});
