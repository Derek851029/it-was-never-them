import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
test("orders are atomic across count, cash, slots, stock and weight", () => {
  const g = new Game(77);
  const shop = g.blocks.find((b) => b.kind === "超市")!;
  g.travel(shop);
  g.key("e");
  const count = g.goods[0];
  for (const bad of [-2, 0, 0.5, NaN, Infinity, count + 1]) {
    g.purchase(0, bad);
    expect([g.pack.cash, g.goods[0], g.pack.bag[0]]).toEqual([420, count, 0]);
  }
  g.purchase(0, 3);
  expect([g.pack.cash, g.goods[0], g.pack.bag[0]]).toEqual([384, count - 3, 3]);
  g.discard(0, 1);
  expect(g.pack.bag[0]).toBe(3);
  g.panel = "背包";
  g.discard(0, 4);
  g.discard(12, 1);
  expect([g.pack.bag[0], g.pack.bag[12]]).toEqual([3, 1]);
  g.discard(0, 2);
  expect(g.pack.bag[0]).toBe(1);
  expect(g.pack.add(5, 27)).toBe(false);
  g.discard(0, 1);
  expect(g.pack.add(5, 27)).toBe(true);
  expect(g.pack.add(5, 1)).toBe(false);
  expect(g.pack.take(5, -1)).toBe(false);
  expect(g.pack.bag[5]).toBe(27);
});
test("photos are bounded, discard stale room captures and only mark known notes", () => {
  const g = new Game(77);
  g.key("p");
  const stale = g.photoRequest!;
  g.travel(g.blocks[0]);
  g.savePhoto(stale, "old");
  expect(g.photos).toHaveLength(0);
  for (let i = 0; i < 22; i++) {
    g.key("p");
    g.savePhoto(g.photoRequest!, String(i));
  }
  expect(g.photos).toHaveLength(16);
  expect(g.photos[0].image).toBe("21");
  expect(new Game(77).photos).toEqual([]);
  g.mark("A0", "可能正常");
  expect(g.notes.A0).toBeUndefined();
});
test("door survey and spatial calls share a recent audible cue, not a hidden population count", () => {
  const g = new Game(77),
    b = g.blocks[g.pets[1].room];
  Object.assign(g.p, b.door);
  const inside = g.pets.filter((a) => a.room === b.id);
  inside.forEach((a) => (a.goal = "Sleep"));
  const survey = () => {
    g.key("r");
    return g.notes["B" + b.id].history[0];
  };
  expect(survey()).toContain("四周安靜");
  const awake = inside[0];
  awake.goal = "Look";
  let heard = false;
  for (let j = 0; j < 60 * 24; j++) {
    g.step(1 / 60);
    if (g.doorCall) {
      heard = true;
      expect(g.doorCall.room).toBe(b.id);
      expect(survey()).toContain("門後傳來短促的叫聲");
      break;
    }
  }
  expect(heard).toBe(true);
  g.key("e");
  expect(g.doorCall).toBeUndefined();
  g.key("q");
  inside.forEach((a) => (a.hp = 0));
  for (let j = 0; j < 60 * 24; j++) g.step(1 / 60);
  expect(g.doorCall).toBeUndefined();
  expect(survey()).toContain("四周安靜");
});
