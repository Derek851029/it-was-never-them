import { snapshot, restore } from "../packages/simulation/snapshot";
import { collapses, collapseSeconds } from "../packages/engine/fall";
import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
test("complete loop without seed-specific inventory or quest flags", () => {
  for (const seed of [1, 2, 42, 77, 800]) {
    const g = new Game(seed),
      a = g.pets[0],
      m = g.pets[1];
    const wait = (s: number) => {
      for (let i = 0; i < 60 * s; i++) g.step(1 / 60);
    };
    g.travel(g.blocks[8]);
    g.key("e");
    for (let i = 0; i < 4; i++) g.purchase(0);
    g.key("escape");
    g.key("q");
    Object.assign(g.p, { x: a.x, z: a.z - 1 });
    g.key("r");
    for (let i = 0; i < 3; i++) {
      g.key("g");
      wait(2.3);
    }
    g.key("t");
    expect(a.command).toBe("follow");
    g.p.x += 3;
    const x = a.x;
    wait(0.45);
    expect(a.x).toBeGreaterThan(x);
    g.story.command(g, a, "wait");
    g.travel(g.blocks[m.room]);
    g.p.x = -1;
    g.key("r");
    g.key("r");
    g.key("f");
    g.key("r");
    g.key("f");
    g.key("g");
    g.key("q");
    expect(g.discovered.size).toBe(1);
    g.travel(g.blocks[0]);
    g.story.base(g, "建立");
    g.story.command(g, a, "home");
    expect(a.command).toBe("returning");
    expect(a.room).toBe(-1);
    wait(9);
    expect(a.command).toBe("home");
    expect(a.room).toBe(0);
    g.travel(g.blocks.find((b) => b.kind === "五金行"));
    g.key("l");
    g.travel(g.blocks[0]);
    g.story.store(g, 10, true);
    expect(g.story.storage[10]).toBe(1);
    g.story.store(g, 10, false);
    g.story.base(g, "升級");
    g.story.base(g, "製作");
    expect(g.pack.bag[11]).toBe(2);
    for (const k of ["公園", "廢屋", "工廠"]) {
      g.travel();
      Object.assign(g.p, g.blocks.find((b) => b.kind === k)!.door);
      g.key("r");
    }
    expect(g.story.records.size).toBe(3);
    wait(5);
    g.travel(g.blocks[m.room]);
    g.key("x");
    wait(0.7);
    g.key("x");
    expect(m.hp).toBe(0);
    g.travel(g.blocks.find((b) => b.kind === "倉庫"));
    g.key("e");
    expect(g.panel).toBe("發射機");
    g.story.relay.code.forEach((n, i) => g.story.relay.choose(g, i, n));
    g.story.relay.cut(g);
    expect(g.end).toBe("天亮以前");
  }
});
test("second pulse stays on the stunned target when a faster monster overtakes it", () => {
  const g = new Game(77);
  const [first, rival] = g.pets.slice(1, 3);
  g.travel(g.blocks[first.room]);
  for (const m of [first, rival]) {
    m.stage = "Transformed";
    m.x = 0;
  }
  first.z = -1.5;
  rival.z = -1.3;
  g.pack.bag[11] = 2;
  g.key("x");
  expect(first.hp).toBe(45);
  for (let i = 0; i < 40; i++) g.step(1 / 60);
  expect(rival.z).toBeLessThan(first.z);
  g.key("x");
  expect(first.hp).toBe(0);
  expect(rival.hp).toBe(100);
  expect(g.story.kills).toBe(1);
});

test("pulse explains its purpose and spends a round only on a clear, ready shot", () => {
  const g = new Game(77);
  g.pack.bag[11] = 2;
  g.key("x");
  expect(g.prompt).toContain("擊暈");
  expect(g.pack.bag[11]).toBe(2);
  const m = g.pets[1];
  g.travel(g.blocks[m.room]);
  Object.assign(m, { stage: "Changing", next: g.time + 0.2, x: 0, z: -1.5 });
  expect(g.hint).toContain("變形中");
  g.key("x");
  expect(g.prompt).toContain("等牠成形");
  expect(g.notice).toBe(m.next);
  expect(g.pack.bag[11]).toBe(2);
  m.stage = "Transformed";
  expect(g.hint).toContain("脈衝擊暈 × 2");
  g.p.yaw = Math.PI;
  expect(g.hint).not.toContain("脈衝擊暈");
  g.key("x");
  expect(g.prompt).toContain("6 公尺");
  expect(g.pack.bag[11]).toBe(2);
  g.p.yaw = 0;
  g.key("x");
  expect(g.prompt).toContain("擊暈");
  expect(m.stun).toBeCloseTo(g.time + 2.4);
  expect(g.pack.bag[11]).toBe(1);
  g.key("x");
  expect(g.prompt).toContain("冷卻");
  expect(g.pack.bag[11]).toBe(1);
  for (let i = 0; i < 35; i++) g.step(1 / 60);
  expect(g.prompt).not.toContain("冷卻");
  g.key("x");
  expect(m.hp).toBe(0);
  expect(g.pack.bag[11]).toBe(0);
  expect(g.prompt).toContain("擊退");
});

test("a defeated hunter collapses once without being able to bite, spread or take another shot", () => {
  const g = new Game(77),
    a = g.pets[1];
  g.travel(g.blocks[a.room]);
  g.discovered.add(1);
  g.pack.bag[11] = 2;
  Object.assign(a, { x: 0, z: -2.8, hp: 45, hit: 0.1, stage: "Transformed" });
  g.key("x");
  expect(g.near).not.toContain(a);
  expect(collapses(g).get(a.id)).toBe(0);
  expect(a.hit).toBe(0);
  expect(g.story.kills).toBe(1);
  for (let i = 0; i < 45; i++) g.step(1 / 60);
  const s = restore(snapshot(g));
  expect(collapses(s).get(a.id)).toBeCloseTo(0.75 / collapseSeconds);
  s.key("x");
  expect(s.pack.bag[11]).toBe(1);
  expect(s.story.kills).toBe(1);
  s.panel = "暫停";
  s.step(2);
  expect(collapses(s)).toEqual(collapses(g));
  s.panel = "";
  for (let i = 0; i < 60; i++) s.step(1 / 60);
  expect(collapses(s).size).toBe(0);
  expect(s.p.hp).toBe(100);
  expect(s.contacts.some((e) => e.source === a.id)).toBe(false);
});
