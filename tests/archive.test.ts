import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { snapshot, restore } from "../packages/simulation/snapshot";
import {
  Archive,
  readSlot,
  decode,
  keyOf,
  type Slot,
} from "../packages/simulation/archive";
import { reveal } from "../packages/simulation/outbreak";

function disk() {
  const files = new Map<string, string>();
  const db = {
    getItem: (k: string) => files.get(k) ?? null,
    setItem: (k: string, v: string) => {
      files.set(k, v);
    },
    removeItem: (k: string) => {
      files.delete(k);
    },
  };
  const storage = () => db;
  return {
    files,
    db,
    open: (i: Slot = 1) => new Archive(readSlot(i, storage), storage),
  };
}
function run(g: Game, seconds: number) {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
}
test("snapshot resumes autonomous branches at the same fixed step", () => {
  for (const seed of [1, 77, 934, 0xffffffff]) {
    const g = new Game(seed),
      a = g.pets[0],
      m = g.pets[1];
    g.pack.bag[0] = 5;
    g.key("r");
    g.key("g");
    g.story.level = 1;
    a.command = "wait";
    reveal(g, m);
    g.story.command(g, a, "home");
    g.story.collected.set(14, Infinity);
    g.people[2].relation = 7;
    run(g, 2.5);
    const restored = restore(JSON.parse(JSON.stringify(snapshot(g))));
    expect(restored.story.collected.get(14)).toBe(Infinity);
    expect(restored.time).toBe(g.time);
    expect(restored.pets[0].command).toBe("returning");
    run(g, 120);
    run(restored, 120);
    expect(snapshot(restored)).toEqual(snapshot(g));
    expect(restored.events.some((e) => e.stage === "Incubating")).toBeTruthy();
    expect(restored.pets[0].command).toBe("home");
  }
});
test("checkpoint is distinct from a dangerous save across reloads and death", () => {
  const { open } = disk(),
    a = open(),
    g = new Game(77);
  g.travel(g.blocks[8]);
  g.key("e");
  g.purchase(0);
  g.p.hp = 27;
  g.p.hunger = 72;
  g.key("escape");
  expect(a.save(g, "manual")).toBe(true);
  const m = g.pets[1];
  g.travel(g.blocks[m.home]);
  reveal(g, m);
  expect(a.save(g, "manual")).toBe(false);
  expect(a.save(g)).toBe(true);
  const b = open(),
    loaded = restore(b.entry.file!.state);
  expect(loaded.room).toBe(loaded.blocks[m.home]);
  expect(loaded.pets[1].stage).toBe("Changing");
  run(loaded, 30);
  expect(loaded.end).toBe("迷失霧港");
  expect(loaded.p.hunger).toBe(0);
  expect(b.save(loaded)).toBe(false);
  expect(loaded.fatalBite?.id).toBe(m.id);
  expect(b.retry()!.p).toMatchObject({ hp: 100, hunger: 0 });
  expect(b.retry()!.fatalBite).toBeUndefined();
  expect(b.checkpoint!.p.hp).toBe(27);
  expect(restore(b.entry.file!.state).p.hp).toBe(27);
  expect(b.checkpoint!.p.hunger).toBe(72);
  const safe = b.checkpoint!;
  expect(safe.local).toBe(8);
  expect(safe.pack.cash).toBe(408);
  expect(safe.events).toEqual([]);
  expect(safe.pack).not.toBe(g.pack);
});
test("independent slots, import, migration, invalid IDs and corrupt primary recovery", () => {
  const { open, files } = disk(),
    a = open(),
    g = new Game(5);
  expect(a.save(g)).toBe(true);
  run(g, 5);
  expect(a.save(g)).toBe(true);
  const raw = a.export(),
    v1 = { version: 1, world: snapshot(g), savedAt: 100 };
  const b = open(2);
  b.import(JSON.stringify(v1));
  expect(decode(b.export())).toMatchObject({ version: 2, state: { seed: 5 } });
  const c = open(3);
  c.import(raw);
  expect(() => c.import('{"version":3,"savedAt":1}')).toThrow();
  v1.world.pets[0].id = 2;
  expect(() => c.import(JSON.stringify(v1))).toThrow();
  expect(c.entry.file!.state.pets[0].id).toBe(0);
  files.set(keyOf(1), "{");
  const damaged = open();
  expect(damaged.entry.file).toBeUndefined();
  damaged.recover();
  expect(open().entry.file!.state.time).toBe(0);
  c.remove();
  expect(open(3).entry.empty).toBe(true);
  expect(open(2).entry.file!.state.time).toBeCloseTo(5);
});
test("quota, denied access, stale tab and failed replacement preserve valid data", () => {
  const { open, files, db } = disk(),
    a = open(),
    stale = open(),
    g = new Game(9);
  expect(a.save(g)).toBe(true);
  const before = files.get(keyOf(1));
  expect(stale.save(new Game(100))).toBe(false);
  expect(stale.status).toContain("分頁");
  const write = db.setItem;
  db.setItem = (k, v) => {
    if (k === keyOf(1)) throw new DOMException("full", "QuotaExceededError");
    write(k, v);
  };
  run(g, 3);
  expect(a.save(g)).toBe(false);
  expect(a.status).toContain("空間");
  expect(files.get(keyOf(1))).toBe(before);
  expect(decode(a.export(g)).state.time).toBeCloseTo(3);
  db.setItem = write;
  expect(a.save(g)).toBe(true);
  const denied = () => {
    throw new DOMException("denied", "SecurityError");
  };
  const no = new Archive(readSlot(1, denied), denied);
  expect(no.save(g)).toBe(false);
  expect(no.status).toContain("禁止");
});
test("autosaves follow simulation time and milestones, never frame rate", () => {
  const { open } = disk(),
    g = new Game(5),
    a = open();
  a.save(g);
  const before = a.entry;
  for (let i = 0; i < 1000; i++) a.poll(g);
  expect(a.entry).toBe(before);
  run(g, 46);
  a.poll(g);
  expect(a.entry).not.toBe(before);
  g.fed.add(0);
  a.poll(g);
  expect(a.entry.file!.state.fed).toEqual([0]);
});

test("shared checkpoint photographs resolve exactly, missing references are rejected", () => {
  const { open } = disk(),
    a = open(),
    g = new Game(1);
  g.photograph();
  g.savePhoto(g.photoRequest!, "data:image/jpeg;base64,/9j/AA==");
  expect(a.save(g)).toBe(true);
  g.wound = 10;
  expect(a.save(g)).toBe(true);
  const raw = JSON.parse(a.export());
  expect(raw.checkpoint.photos[0].image).toBe(0);
  expect(open().checkpoint!.photos).toEqual(g.photos);
  raw.checkpoint.photos[0].image = 3;
  expect(() => decode(JSON.stringify(raw))).toThrow();
});

test("a pause, background and page exit at one tick retain the last distinct backup and honor edits", () => {
  const { open, db, files } = disk(),
    a = open(),
    g = new Game(77);
  expect(a.save(g, "new")).toBe(true);
  const initial = files.get(keyOf(1));
  g.key("f");
  expect(a.save(g)).toBe(true);
  const prior = files.get(keyOf(1));
  let writes = 0;
  const put = db.setItem;
  db.setItem = (k, v) => {
    writes++;
    put(k, v);
  };
  expect(a.save(g)).toBe(true);
  expect(a.save(g)).toBe(true);
  expect(writes).toBe(0);
  expect(a.save(g, "manual")).toBe(true);
  expect(files.get(keyOf(1) + ".backup")).toBe(initial);
  expect(open().entry.previous?.state.p.lamp).toBe(false);
  const stale = open();
  g.config.volume = 0;
  expect(a.save(g)).toBe(true);
  expect(open().entry.file?.state.config.volume).toBe(0);
  expect(open().entry.previous?.state.p.lamp).toBe(true);
  expect(stale.save(restore(decode(prior!).state))).toBe(false);
  expect(stale.status).toContain("分頁");
});
