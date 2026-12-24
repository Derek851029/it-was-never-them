import { test, expect } from "vitest";
import { Quality } from "../packages/engine/quality";
import { Game } from "../packages/simulation";
import { reveal } from "../packages/simulation/outbreak";
import { snapshot } from "../packages/simulation/snapshot";
test("automatic detail rejects transient spikes, falls under load and slowly recovers", () => {
  const adaptive = new Quality(true);
  const frames = (dt: number, n: number) =>
    Array.from({ length: n }, () => adaptive.sample(dt, 0, 400000, 3).detail);
  expect(new Set(frames(50, 25))).toEqual(new Set([0.8]));
  expect(frames(50, 60).at(-1)).toBe(0.55);
  expect(new Set(frames(16, 380))).toEqual(new Set([0.55]));
  expect(frames(16, 450).at(-1)).toBe(0.8);
  expect(adaptive.sample(16, -1, 400000, 3).resolution).toBeGreaterThanOrEqual(
    1 / 0.55,
  );
  expect(adaptive.sample(16, 1, 4000000, 3).resolution).toBeGreaterThan(2);
});
test("graphics tier does not affect offscreen infection, survival or movement", () => {
  function branch(quality: number) {
    const g = new Game(77);
    g.config.quality = quality;
    reveal(g, g.pets[1]);
    g.keys.add("w");
    for (let i = 0; i < 60 * 160; i++) g.step(1 / 60);
    const d = snapshot(g);
    d.config.quality = 1;
    return d;
  }
  const high = branch(1);
  expect(high.events.length).toBeGreaterThan(3);
  for (const mode of [0, -1, 0.55]) expect(branch(mode)).toEqual(high);
});
