import { expect, test } from "vitest";
import { Game } from "../packages/simulation";
import { care } from "../packages/simulation/team";
import { restore, snapshot } from "../packages/simulation/snapshot";

test("selected water survives a save and only the observed target drinks, even when hungry", () => {
  const g = new Game(77);
  g.trip.begin(g);
  g.pack.add(0);
  g.pack.add(5, 2);
  g.p.hunger = 50;
  Object.assign(g.pets[0], { thirst: 78, hunger: 80, energy: 43 });
  g.use(5);
  expect([g.p.hunger, g.pack.selected, g.pack.bag[5]]).toEqual([50, 5, 2]);
  g.key("g");
  expect(g.pack.bag[5]).toBe(2);
  g.key("r");
  expect(g.observation).toContain("口渴");
  expect(g.hint).toContain("給水");
  const saved = restore(snapshot(g)),
    dog = saved.pets[0];
  saved.key("g");
  saved.key("g");
  expect([saved.pack.bag[5], saved.pack.bag[0], saved.p.hunger]).toEqual([
    1, 1, 50,
  ]);
  expect(dog).toMatchObject({
    thirst: 0,
    energy: 65,
    hunger: 80,
    goal: "Drink",
    speed: 0,
    meals: 0,
    trust: 0,
  });
  expect(dog.memory).toContain("補水");
  expect(saved.fed.size).toBe(0);
  for (let i = 0; i < 60; i++) saved.step(1 / 60);
  expect(dog.goal).toBe("Drink");
  for (let i = 0; i < 90; i++) saved.step(1 / 60);
  saved.key("g");
  expect(saved.pack.bag[5]).toBe(1);
  saved.key("1");
  saved.key("g");
  expect(saved.pack.bag[0]).toBe(0);
  expect(saved.fed.has(0)).toBe(true);
});

test("water cannot bypass range, inventory, transformation or observation rules", () => {
  const g = new Game(77),
    a = g.pets[0];
  g.key("r");
  g.key("6");
  expect(g.pack.selected).toBe(5);
  g.key("g");
  expect(g.message).toContain("飲用水");
  g.pack.add(5, 2);
  a.x += 10;
  g.key("g");
  a.x -= 10;
  a.stage = "Changing";
  g.key("g");
  a.stage = "Transformed";
  g.key("g");
  expect(g.pack.bag[5]).toBe(2);
  a.stage = "Immune";
  const cat = g.pets.at(-1)!;
  Object.assign(cat, { x: g.p.x + 1, z: g.p.z, thirst: 81 });
  g.key("z");
  expect(g.target).toBe(cat);
  g.key("g");
  expect(g.pack.bag[5]).toBe(2);
  g.key("r");
  g.key("g");
  expect(cat.thirst).toBe(0);
  expect(a.thirst).toBe(20);
  expect(g.pack.bag[5]).toBe(1);
});

test("companion care uses the same drink action and cannot spend twice", () => {
  const g = new Game(77),
    dog = g.pets[0];
  dog.command = "follow";
  g.pack.add(5, 2);
  g.key("k");
  care(g, dog, 5);
  care(g, dog, 5);
  expect(dog).toMatchObject({ thirst: 0, goal: "Drink" });
  expect(g.pack.bag[5]).toBe(1);
});

test("street and indoor dialogue log what was said, survive reload and stay separate from old broadcasts", () => {
  const g = new Game(4),
    n = g.people.find((n) => n.id % 4 === 3)!,
    b = g.blocks[n.id];
  const old = snapshot(g);
  const legacy = restore({
    ...old,
    conversations: undefined,
    broadcast: ["原有街坊消息"],
  });
  expect(legacy.broadcast).toEqual(["原有街坊消息"]);
  expect(legacy.conversations).toEqual([]);
  n.relation = 3;
  Object.assign(g.p, { x: b.x, z: b.door.z - b.dir * 3.5 });
  g.key("e");
  const first = g.message;
  expect(first).toContain(n.title);
  g.key("e");
  expect(g.conversations).toEqual([
    {
      speaker: n.id,
      day: 1,
      time: g.clock,
      place: b.name + " 門外",
      text: first,
    },
  ]);
  g.weather = "雨";
  g.travel(b);
  g.p.z = 2;
  g.time = n.talkingUntil;
  g.key("e");
  expect(g.message).not.toBe(first);
  const copy = restore(snapshot(g));
  expect(copy.conversations.map((c) => c.text)).toEqual([g.message, first]);
  expect(copy.conversations[0].place).toBe(b.name);
  expect(new Game(4).conversations).toEqual([]);
});

test("camp conversations are repeatable after cooldown but the water gift is unique", () => {
  const g = new Game(77);
  g.trip.begin(g);
  g.trip.book.chapter = 3;
  g.trip.record(g, "camp", "營地");
  const b = g.trip.address(g, "停車場");
  Object.assign(g.p, { x: b.x - 2, z: b.z - 3 });
  g.key("e");
  const quote = g.message;
  expect(quote).toContain("多虧你");
  for (let i = 0; i < 130; i++) {
    g.time += 4;
    g.key("e");
  }
  expect(g.pack.bag[5]).toBe(1);
  const copy = restore(snapshot(g));
  expect(copy.conversations).toHaveLength(128);
  expect(copy.conversations[0]).toMatchObject({
    text: quote,
    place: b.name + " 營地",
    time: g.clock,
  });
  expect(
    copy.trip.book.log.filter((e) => e.id.startsWith("talk-camp-")),
  ).toHaveLength(1);
});
