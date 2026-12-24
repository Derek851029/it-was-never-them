import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { leads } from "../packages/simulation/relay";
function advance(g: Game, s: number) {
  for (let i = 0; i < 60 * s; i++) g.step(1 / 60);
}
test("the same view never unlocks a response, a changed stimulus does", () => {
  const g = new Game(77);
  g.pack.bag[0] = 4;
  g.key("r");
  g.key("g");
  const m = g.pets[1];
  g.travel(g.blocks[m.room]);
  g.p.x = -1;
  for (let i = 0; i < 30; i++) g.key("r");
  g.key("g");
  expect(m.visits).toBe(1);
  expect(g.discovered.size).toBe(0);
  expect(g.pack.bag[0]).toBe(3);
  g.key("f");
  g.key("r");
  expect(m.oddSeen).toBe(true);
  g.key("g");
  expect(m.stage).toBe("Changing");
});
test("director replay, cooldown, quiet opening, room change and pause", () => {
  const run = () => {
    const g = new Game(18);
    advance(g, 30);
    expect(g.director.history).toHaveLength(0);
    g.fed.add(0);
    advance(g, 3);
    expect(g.director.active).toBeDefined();
    g.travel(g.blocks[0]);
    expect(g.director.active).toBeUndefined();
    g.travel();
    g.key("escape");
    advance(g, 30);
    expect(g.time).toBeCloseTo(33);
    g.key("escape");
    advance(g, 380);
    const h = g.director.history;
    expect(h.length).toBeGreaterThan(2);
    for (let i = 1; i < h.length; i++) {
      expect(h[i - 1].at - h[i].at).toBeGreaterThan(25);
      expect(h[i].kind).not.toBe(h[i - 1].kind);
    }
    expect(g.p.hp).toBe(100);
    return h;
  };
  expect(run()).toEqual(run());
});
test("alternate investigations converge without weapon use, wrong switches are recoverable", () => {
  const codes = new Set<string>();
  for (let seed = 0; seed < 48; seed++) {
    const g = new Game(seed),
      a = g.pets[0],
      m = g.pets[1],
      s = g.story;
    g.pack.bag[0] = 5;
    g.key("r");
    for (let i = 0; i < 3; i++) {
      g.key("g");
      advance(g, 2.3);
    }
    g.key("t");
    expect(a.command).toBe("follow");
    g.travel(g.blocks[0]);
    expect(a.room).toBe(-1);
    advance(g, 5);
    expect(a.room).toBe(0);
    expect(g.freeAt(a, 0)).toBe(true);
    s.command(g, a, "wait");
    g.travel(g.blocks[m.room]);
    g.p.x = -1;
    for (const k of ["r", "f", "r", "g", "q"]) g.key(k);
    expect(g.discovered.size).toBe(1);
    g.travel(g.blocks[0]);
    s.base(g, "建立");
    s.command(g, a, "home");
    g.travel(g.blocks.find((b) => b.kind === "五金行"));
    g.key("l");
    g.travel(g.blocks[0]);
    s.base(g, "升級");
    advance(g, 6);
    g.travel(g.blocks[m.room]);
    g.key("r");
    expect(s.relay.traced).toBe(true);
    g.key("q");
    for (const [i, l] of [...leads].reverse().entries()) {
      const kind = l.places[(seed >> i) & 1];
      const b = g.blocks.find((b) => b.kind === kind)!;
      Object.assign(g.p, b.door);
      g.key("r");
      g.key("r");
      expect(s.records.size).toBe(i + 1);
    }
    expect(s.kills).toBe(0);
    g.travel(g.blocks.find((b) => b.kind === "倉庫"));
    g.key("e");
    expect(g.panel).toBe("發射機");
    codes.add(s.relay.code.join(""));
    s.relay.code.forEach((v, i) => s.relay.choose(g, i, 1 - v));
    s.relay.cut(g);
    expect(g.end).toBe("");
    expect(s.relay.feedback).toContain("播送時間");
    s.relay.code.forEach((v, i) => s.relay.choose(g, i, v));
    s.relay.cut(g);
    expect(g.end).toBe("天亮以前");
    expect(s.epilogue(g)).toContain(a.name);
    expect(s.epilogue(g)).toContain("錄下的叫聲");
  }
  expect(codes.size).toBeGreaterThan(2);
});
test("bandages cost water, depleted industrial crates do not refill", () => {
  const g = new Game(77);
  g.travel(g.blocks[0]);
  g.story.level = 1;
  g.p.hp = 15;
  g.pack.add(5);
  g.story.base(g, "休息");
  g.story.base(g, "休息");
  expect(g.p.hp).toBe(50);
  expect(g.pack.bag[5]).toBe(0);
  g.discovered.add(1);
  g.travel(g.blocks.find((b) => b.kind === "工廠"));
  g.key("l");
  g.time += 600;
  g.key("l");
  expect(g.pack.bag[11]).toBe(2);
});

test("ending and shelter count only living arrivals, not orders or absent actors", () => {
  const g = new Game(77),
    a = g.pets[0];
  a.command = "home";
  expect(g.story.sheltered(g)).toEqual([]);
  a.room = 0;
  expect(g.story.sheltered(g)).toEqual([a]);
  g.end = "迷失霧港";
  expect(g.story.epilogue(g)).toBe("");
  a.hp = 0;
  expect(g.story.sheltered(g)).toEqual([]);
});
