import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { restore, snapshot } from "../packages/simulation/snapshot";

test("depletion stops the lamp and its extra visibility in the same step", () => {
  const g = new Game(77);
  g.pack.charge = 0.008;
  g.key("f");
  g.step(1 / 60);
  expect(g.p.lamp).toBe(true);
  expect(g.pack.chargePercent).toBe(1);
  expect(g.p.visibility).toBe(1.45);
  g.step(1 / 60);
  expect(g.pack.charge).toBe(0);
  expect(g.pack.chargePercent).toBe(0);
  expect(g.p.lamp).toBe(false);
  expect(g.p.visibility).toBe(1);
  expect(g.prompt).toContain("手電筒沒電");
  g.evacuated = true;
  g.key("f");
  expect(g.p.lamp).toBe(false);
  expect(g.prompt).toContain("搜集");
});

test("a depleted save cannot briefly light up or spend a spare battery without consent", () => {
  const g = new Game(77);
  g.pack.charge = 0;
  g.pack.add(7, 2);
  g.p.lamp = true;
  const loaded = restore(snapshot(g));
  expect(loaded.p.lamp).toBe(false);
  loaded.key("f");
  expect(loaded.p.lamp).toBe(false);
  expect(loaded.prompt).toContain("背包");
  loaded.key("tab");
  loaded.use(12);
  expect(loaded.p.lamp).toBe(false);
  expect(loaded.pack.bag[7]).toBe(2);
  loaded.use(7);
  expect(loaded.pack.bag[7]).toBe(1);
  expect(loaded.pack.charge).toBe(100);
  loaded.use(12);
  expect(loaded.p.lamp).toBe(true);
  loaded.key("tab");
  loaded.key("f");
  loaded.step(1 / 60);
  expect(loaded.p.lamp).toBe(false);
  expect(loaded.pack.charge).toBe(100);
});
