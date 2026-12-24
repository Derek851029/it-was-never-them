import { test, expect } from "vitest";
import { Game } from "../packages/simulation";
import { snapshot, restore } from "../packages/simulation/snapshot";
import { reveal } from "../packages/simulation/outbreak";

test(
  "three hours of outbreak simulation with food, a shelter and eighteen cold restores",
  { timeout: 60000 },
  () => {
    let g = new Game(77);
    g.trip.begin(g);
    g.trip.book.chapter = 3;
    g.trip.book.decision = "warn";
    g.story.level = 2;
    g.story.storage[0] = 32;
    g.pack.add(6, 25);
    g.pets[0].command = "wait";
    g.story.command(g, g.pets[0], "home");
    reveal(g, g.pets[1]);
    g.travel(g.blocks[0]);
    const identity = g.pets.map((a) => [
      a.id,
      a.name,
      a.home,
      a.breed,
      a.personality,
    ]);
    for (let minute = 1; minute <= 180; minute++) {
      for (let i = 0; i < 3600; i++) g.step(1 / 60);
      if (g.p.hunger >= 55) g.use(6);
      if (minute % 10 === 0) {
        const s = snapshot(g);
        g = restore(JSON.parse(JSON.stringify(s)));
        expect(snapshot(g)).toEqual(s);
        expect(
          g.pets.map((a) => [a.id, a.name, a.home, a.breed, a.personality]),
        ).toEqual(identity);
        expect(g.pets[0].command).toBe("home");
        expect(g.pets[1].stage).toBe("Transformed");
        expect(g.events.some((e) => e.stage === "Incubating")).toBe(true);
        expect(g.tick).toBe(minute * 3600);
        expect(g.end).toBe("");
      }
    }
    expect(g.time).toBeCloseTo(10800);
    expect(g.story.storage[0]).toBeLessThan(32);
  },
);
