import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { snapshot, restore } from "../packages/simulation/snapshot";
import {
  diagram,
  matches,
  runs,
  turn,
  validDraft,
  water,
} from "../packages/simulation/investigations";

test("field plans have reachable solutions independent of gameplay RNG, drafts cannot forge extra pieces", () => {
  for (let seed = 0; seed < 64; seed++) {
    for (let ch = 1; ch <= 5; ch++) {
      const d = diagram(seed, ch);
      expect(validDraft(d, d.initial)).toBe(true);
      expect(matches(d, d.initial)).toBe(false);
      expect(validDraft(d, d.solution)).toBe(true);
      expect(matches(d, d.solution)).toBe(true);
      expect(validDraft(d, [...d.solution, 1])).toBe(false);
      if (ch === 4) {
        expect(water(d.solution).wet.size).toBe(36);
        expect(water(d.solution).leaks).toBe(0);
        expect(validDraft(d, d.solution.map(turn))).toBe(true);
        expect(
          validDraft(
            d,
            d.solution.map(() => 15),
          ),
        ).toBe(false);
      }
    }
  }
});
test("the lighthouse and animal lights each have just one solution from visible row and column counts", () => {
  const rows = Array.from({ length: 256 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => (i >> j) & 1),
  );
  for (const seed of [76, 77]) {
    const { solution } = diagram(seed, 5);
    const choices = (a: number[]) =>
      rows.filter((r) => runs(r) === runs(a)).map((r) => r.join(""));
    const columns = rows[0].map((_, i) =>
      choices(solution.filter((_, j) => j % 8 === i)),
    );
    const opts = rows[0].map((_, i) =>
      choices(solution.slice(8 * i, 8 * i + 8)),
    );
    const found: string[] = [];
    const search = (p: string[]) => {
      if (p.length === 8) {
        found.push(p.join(""));
        return;
      }
      for (const row of opts[p.length]) {
        const next = [...p, row];
        if (
          columns.every((c, i) =>
            c.some((v) => v.startsWith(next.map((r) => r[i]).join(""))),
          )
        )
          search(next);
      }
    };
    search([]);
    expect(found).toEqual([solution.join("")]);
  }
});
test("notebook hints, incomplete attempts, resolving and reload cannot advance time, grant duplicate rewards or alter random streams", () => {
  const g = new Game(77);
  g.trip.begin(g);
  g.trip.book.chapter = 3;
  g.trip.record(g, "camp", "救援名冊");
  const t = g.trip.investigation,
    cursor = g.r.state();
  t.change(g, 11);
  expect(g.trip.book.draft).toEqual([]);
  g.key("v");
  t.change(g, 1);
  expect(g.trip.book.draft).toEqual([]);
  t.help(g);
  expect(t.feedback).toContain("第 2 步");
  t.change(g, 11);
  t.check(g);
  t.choose(g, 1);
  expect(g.story.storage[0]).toBe(0);
  expect(g.r.state()).toBe(cursor);
  for (let i = 0; i < 3600; i++) {
    g.step(1 / 60);
    g.trip.read(g, 1 / 60);
  }
  g.trip.read(g, 86400);
  g.key("v");
  g.key("escape");
  g.trip.read(g, 1);
  const s = snapshot(g),
    loaded = restore(s);
  expect(loaded.time).toBe(0);
  expect(loaded.trip.duration(loaded)).toBeCloseTo(60);
  expect(loaded.trip.book.draft).toEqual([5, 11]);
  expect(loaded.r.state()).toBe(cursor);
  s.book.draft = [5, 6];
  expect(() => restore(s)).toThrow();
});
test("dispatch choice protects companions or changes exposure without undoing prior infection", () => {
  for (const option of [0, 1]) {
    const g = new Game(77);
    g.trip.begin(g);
    g.trip.book.chapter = 4;
    g.trip.book.receiver = 2;
    const a = g.pets[0];
    Object.assign(a, { room: 0, command: "home", fear: 68 });
    const pressure = g.streets.pressure(g, 2);
    g.key("v");
    const task = g.trip.investigation;
    task.sheet(g).solution.forEach((v, i) => {
      for (let j = 0; task.cells(g)[i] !== v && j < 3; j++) task.change(g, i);
    });
    task.check(g);
    task.choose(g, option);
    const next = restore(snapshot(g));
    next.pets[0].fear = 68;
    next.refuge.tend(next);
    expect(next.pets[0].fear).toBe(option ? 68 : 63);
    expect(next.streets.pressure(next, 2)).toBeCloseTo(
      pressure * (option ? 0.8 : 1),
    );
  }
});
