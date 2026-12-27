import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import {
  answer,
  callFor,
  contact,
  familyCount,
  familyStatus,
  inTent,
} from "../packages/simulation/families";
import { familyGifts } from "../packages/content/families";
import { restore, snapshot } from "../packages/simulation/snapshot";
import { spread } from "../packages/simulation/outbreak";

function camp(seed = 77) {
  const g = new Game(seed);
  g.trip.begin(g);
  g.trip.book.chapter = 3;
  g.trip.book.decision = "warn";
  g.trip.record(g, "camp", "營地");
  g.story.level = 2;
  g.refuge.state.installed.push("radio");
  g.fed.add(0);
  g.evacuated = true;
  return g;
}
function meet(g: Game, id: number) {
  const a = g.pets[id];
  g.travel(g.blocks[a.home]);
  Object.assign(g.p, { x: a.x, z: a.z - 0.3, noise: 0 });
  g.focus = a.id;
  g.p.lamp = false;
  g.p.low = false;
  g.key("r");
  const cue = callFor(g, a)[0];
  g.p.lamp = cue === "光";
  g.p.low = !g.p.lamp;
  g.key("r");
  g.key("v");
}
function escort(g: Game, id: number) {
  const a = g.pets[id];
  answer(g, a, "接通家人的聲音");
  g.key("v");
  g.pack.selected = a.prefer;
  g.pack.add(a.prefer);
  g.key("g");
  g.key("t");
  expect(a.command).toBe("follow");
  g.travel();
  Object.assign(g.p, g.trip.address(g, "停車場").door);
  for (let i = 0; i < 2400 && !g.choices.includes(a); i++) g.step(1 / 60);
  expect(g.choices).toContain(a);
  g.key("v");
}
test("a family recognizes only a nearby animal with the recalled stimulus, even with duplicate names", () => {
  const g = camp(),
    a = g.pets[22],
    other = g.pets[14];
  other.name = a.name;
  g.key("v");
  answer(g, a, "接通家人的聲音");
  expect(a.trust).toBe(0);
  g.key("v");
  meet(g, a.id);
  const expected = callFor(g, a)[0];
  const senses = a.senses;
  a.senses = senses.filter((s) => s !== expected);
  expect(contact(g, a)).toBeUndefined();
  a.senses = senses;
  expect(contact(g, other)).toBeUndefined();
  g.refuge.state.installed = [];
  expect(contact(g, a)).toBeUndefined();
  g.refuge.state.installed.push("radio");
  expect(contact(g, a)).toBe("接通家人的聲音");
  answer(g, a, "接通家人的聲音");
  answer(g, a, "接通家人的聲音");
  expect(a.trust).toBe(22);
  expect(other.trust).toBe(0);
  expect(familyCount(restore(snapshot(g))).heard).toBe(1);
});
test("walking a companion to its owner frees a place, changes the relationship and preserves identity through a save", () => {
  let g = camp();
  meet(g, 22);
  escort(g, 22);
  const a = g.pets[22],
    gift = familyGifts[g.blocks[a.home].q];
  const who = g.people.find((p) => p.id === a.home)!;
  const start = who.relation;
  const cash = g.pack.cash;
  expect(contact(g, a)).toBe("交給家人");
  answer(g, a, "交給家人");
  answer(g, a, "交給家人");
  expect(g.story.storage[gift]).toBe(1);
  expect(g.pack.cash).toBe(cash + 40);
  expect(g.trip.book.log.at(-1)?.place).toBe("海棠里停車場 營地");
  expect(who.relation).toBe(start + 2);
  expect(g.story.getAllies(g)).not.toContain(a);
  expect(g.near).not.toContain(a);
  expect(inTent(g, a)).toBe(true);
  const d = snapshot(g);
  g = restore(d);
  for (let i = 0; i < 610; i++) g.step(1 / 60);
  expect(g.pets[22].hunger).toBeLessThan(a.hunger);
  expect(familyCount(g)).toMatchObject({ reunited: 1, heard: 0, warned: 0 });
  expect(g.pets[22].home).toBe(a.home);
  expect(contact(g, g.pets[22])).toBeUndefined();
  d.pets[22].room = -1;
  expect(() => restore(d)).toThrow(/尋親/);
  d.pets[22].room = a.room;
  d.pets[22].stage = "Incubating";
  expect(() => restore(d)).toThrow(/尋親/);
});
test("screening cannot cure a passenger or erase a later warning, including after change and a lost trail", () => {
  const g = camp();
  meet(g, 22);
  escort(g, 22);
  const a = g.pets[22];
  g.discovered.add(1);
  a.stage = "Incubating";
  a.source = 1;
  a.next = g.time + 5;
  answer(g, a, "交給家人");
  expect(familyStatus(g, a)).toBe("已聯絡");
  expect(a.next).toBe(g.time + 5);
  g.key("v");
  g.time = a.next;
  spread(g);
  g.time = a.next;
  spread(g);
  expect(a.command).toBe("");
  g.travel(g.blocks[a.home]);
  g.key("v");
  expect(contact(g, a)).toBe("回報名牌");
  answer(g, a, "回報名牌");
  expect(familyCount(restore(snapshot(g)))).toMatchObject({
    heard: 0,
    warned: 1,
    reunited: 0,
  });
  expect(g.story.storage[5]).toBe(0);
});
test("a dangerous occupant can be reported without feeding it, a lost tag cannot be resolved remotely", () => {
  const g = camp();
  const a = g.pets[1];
  meet(g, a.id);
  expect(a.oddSeen).toBe(true);
  expect(contact(g, a)).toBe("通報異常");
  answer(g, a, "通報異常");
  expect(a.meals).toBe(0);
  expect(familyStatus(g, a)).toBe("已示警");
  const missing = g.pets[22];
  missing.hp = 0;
  expect(contact(g, missing)).toBeUndefined();
  g.travel(g.blocks[missing.home]);
  g.panel = "旅程";
  expect(contact(g, missing)).toBe("回報名牌");
});
test("the roster covers each generated household pet once with no impact on world RNG", () => {
  for (const seed of [0, 1, 42, 77, 111, 2 ** 32 - 1]) {
    const g = camp(seed);
    const state = g.r.state();
    expect(familyCount(g).total).toBe(
      g.people.flatMap((p) => p.animals).length,
    );
    expect(
      g.pets.filter((a) => a.home >= 0).every((a) => callFor(g, a)[1]),
    ).toBe(true);
    expect(g.r.state()).toBe(state);
  }
});
