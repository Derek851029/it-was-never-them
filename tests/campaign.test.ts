import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { snapshot, restore } from "../packages/simulation/snapshot";
import { departures } from "../packages/content/campaign";
import { reveal } from "../packages/simulation/outbreak";

function trip(seed: number, warn: boolean) {
  let g = new Game(seed);
  const visit = (kind: string) => {
    const b = g.trip.address(g, kind);
    g.travel();
    Object.assign(g.p, b.door);
    g.key("e");
  };
  const field = (kind: string) => {
    visit(kind);
    g.key("b");
  };
  const run = (seconds: number) => {
    for (let i = 0; i < 60 * seconds; i++) g.step(1 / 60);
  };
  const solve = (ch: number) => {
    const task = g.trip.investigation;
    expect(g.trip.chapter).toBe(ch);
    expect(task.active(g)).toBe(true);
    g.key("v");
    task.check(g);
    expect(task.solved(g)).toBe(false);
    const plan = task.sheet(g);
    plan.solution.forEach((v, i) => {
      if (ch === 1) task.change(g, i, v);
      if (ch === 2 || ch === 3) task.change(g, v);
      if (ch === 4)
        for (let j = 0; task.cells(g)[i] !== v && j < 3; j++) task.change(g, i);
      if (ch === 5 && v) task.change(g, i);
    });
    g = restore(JSON.parse(JSON.stringify(snapshot(g))));
    g.key("v");
    const loaded = g.trip.investigation;
    expect(loaded.cells(g)).toEqual(plan.solution);
    const cash = g.pack.cash;
    loaded.check(g);
    expect(g.pack.cash).toBe(cash + 40);
    expect(loaded.solved(g)).toBe(true);
    if (ch === 2) return;
    loaded.choose(g, warn ? 0 : 1);
    const result = snapshot(g);
    loaded.choose(g, warn ? 1 : 0);
    expect(snapshot(g)).toEqual(result);
    g.key("v");
  };
  g.trip.begin(g);
  reveal(g, g.pets[1]);
  expect(g.discovered.size).toBe(0);
  field("超市");
  g.pack.buy(g.shops[8], 0, 5);
  g.travel();
  Object.assign(g.p, { x: 6, z: 0.2 });
  for (let i = 0; i < 3; i++) {
    if (!i) g.key("r");
    g.key("g");
    run(2.2);
  }
  g.key("t");
  expect(g.pets[0].command).toBe("follow");
  g.story.command(g, g.pets[0], "wait");
  field("公園");
  field("寄養戶");
  expect(g.knocking?.pattern).toBe("dog");
  expect(g.trip.text(g, "bell")).toContain(g.pets[1].name);
  expect(g.trip.chapter).toBe(1);
  solve(1);
  expect(g.trip.chapter).toBe(2);
  g = restore(snapshot(g));
  for (const kind of ["停車場", "便利店", "寵物店"]) field(kind);
  solve(2);
  const n = g.trip.channel(g);
  g.trip.decide(g, (n + 1) % 3, true);
  expect(g.trip.unlocked).toBe(false);
  g.trip.decide(g, n, warn);
  g.trip.decide(g, n, !warn);
  expect(g.trip.book.decision).toBe(warn ? "warn" : "silent");
  g.key("v");
  visit("寄養戶");
  g.p.x = -1;
  for (const k of ["r", "f", "r", "g", "q"]) g.key(k);
  expect(g.trip.chapter).toBe(3);
  visit("住所");
  g.story.base(g, "建立");
  g.story.command(g, g.pets[0], "home");
  field("避難戶");
  field("停車場");
  solve(3);
  expect(g.story.storage[warn ? 8 : 5]).toBe(2);
  visit("五金行");
  g.key("l");
  visit("住所");
  expect(g.knocking?.pattern).toBe("echo");
  g.key("e");
  g.refuge.answer(g, warn);
  g.refuge.answer(g, !warn);
  expect(g.refuge.reply(g)?.id).toBe(
    warn ? "door-reply-tap" : "door-reply-wait",
  );
  g.key("escape");
  g.story.base(g, "升級");
  run(26);
  expect(g.trip.chapter).toBe(4);
  g = restore(snapshot(g));
  visit("廢屋");
  g.key("b");
  g.key("b");
  expect(g.trip.book.below).toBe(false);
  for (const kind of ["寵物店", "廢屋", "工廠"]) {
    field(kind);
    g.key("r");
  }
  visit("住所");
  g.key("e");
  g.trip.research(g);
  g.trip.research(g);
  g.key("escape");
  expect(g.trip.book.receiver).toBe(2);
  solve(4);
  field("廢屋");
  g = restore(snapshot(g));
  expect(g.trip.book.below).toBe(true);
  g.key("b");
  expect(g.trip.has("origin")).toBe(false);
  g.p.z = 3;
  g.key("b");
  g.key("q");
  expect(g.trip.book.log.find((e) => e.id === "origin")?.place).toBe(
    "松川里廢屋 · 地下泵房",
  );
  expect(g.room?.kind).toBe("廢屋");
  expect(g.trip.book.below).toBe(false);
  visit("寄養戶");
  g.key("r");
  g.key("q");
  run(1);
  expect(g.trip.chapter).toBe(5);
  visit("倉庫");
  expect(g.story.ready(g)).toBe(false);
  solve(5);
  g.key("e");
  const r = g.story.relay;
  r.cut(g);
  expect(g.panel).toBe("發射機");
  r.code.forEach((x, i) => r.choose(g, i, x));
  r.cut(g);
  expect(g.panel).toBe("最後的選擇");
  return g;
}
test("seeded campaign visits all chapters, restores inside the vault and protects final choices", () => {
  for (const seed of [0, 1, 15, 42, 77, 91, 213, 824, 0xffffffff]) {
    const warn = !!(seed % 2),
      g = trip(seed, warn);
    for (const ending of departures) {
      const clone = restore(snapshot(g));
      clone.key("e");
      clone.story.relay.cut(clone);
      clone.trip.final(clone, ending.id);
      expect(clone.end).toBe(!warn && ending.id === "reply" ? "" : ending.name);
      if (clone.end) {
        const text = clone.trip.book.log.find(
          (e) => e.id === "ending-" + ending.id,
        )?.text;
        expect(text).toContain(clone.trip.lastMessage(clone, ending.id));
        if (warn) expect(text).toContain("第四下");
        else expect(text).not.toContain("第四下");
      }
    }
  }
});
test("pre-expansion snapshots retain the original story and reject forged basement locations", () => {
  const g = new Game(77),
    s = snapshot(g);
  expect(restore({ ...s, book: undefined }).trip.chapter).toBe(0);
  expect(() =>
    restore({ ...s, book: { ...s.book, receiver: 2, below: true } }),
  ).toThrow();
});
test("observation pins an individual when two pets cross, Z still cycles", () => {
  const g = new Game(77);
  g.travel(g.blocks[g.pets[1].home]);
  g.p.x = -1;
  const a = g.pets[1],
    b = g.pets[2];
  b.name = a.name;
  g.key("r");
  expect(g.target).toBe(a);
  Object.assign(b, { x: -1, z: -3 });
  expect(g.target).toBe(a);
  g.key("z");
  expect(g.target).toBe(b);
  g.travel();
  expect(g.focus).toBe(-1);
});
test("an ending is recorded before teardown and the playable warehouse choice can be restored", () => {
  const g = trip(77, true);
  let final: ReturnType<typeof snapshot> | undefined;
  g.onCheckpoint = () => {
    expect(g.end).toBe("");
    final = snapshot(g);
  };
  const before = g.pack.cash;
  g.trip.final(g, "stay");
  expect(g.pack.cash).toBe(before + 40);
  expect(final).toBeDefined();
  const loaded = restore(final);
  expect(loaded.end).toBe("");
  expect(loaded.trip.endings.map((d) => d.id)).toEqual(["stay"]);
  loaded.key("e");
  loaded.story.relay.cut(loaded);
  loaded.trip.final(loaded, "leave");
  expect(loaded.trip.endings).toHaveLength(2);
  expect(loaded.end).toBe("最後一班渡輪");
});
