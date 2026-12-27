import type { Game } from "./index";
import { remember, steer, type Animal } from "../ai";
import { clamp, distance } from "../shared";
import { items, waterId } from "../content";
export const active = (a: Animal) =>
  ["follow", "guard", "search"].includes(a.command);
export const assigned = (a: Animal) =>
  !!a.command && !["home", "returning"].includes(a.command);
export const beds = (g: Game) =>
  g.story.level ? g.story.level + 1 + (g.refuge.has("beds") ? 2 : 0) : 0;
export const role = (a: Animal) =>
  ["拾回", "聽風", "護衛", "鑽探", "聽風", "護衛", "追蹤", "拾回", "鑽探"][
    a.breed
  ];
export const alertRange = (a: Animal) =>
  6 +
  (role(a) === "聽風" ? 4 : 0) +
  (a.personality === "膽小" ? 2 : 0) +
  a.attachment / 50;
export const strength = (a: Animal) =>
  (role(a) === "護衛" ? 0.5 : 0.26) +
  a.attachment / 400 +
  (a.personality === "親人" ? 0.08 : 0);
export function allows(g: Game, a: Animal, order: string) {
  if (order === "home") {
    if (
      g.trip.chapter &&
      g.story.getAllies(g).filter((b) => b !== a && !assigned(b)).length >=
        beds(g)
    )
      return "休息區已滿，先擴建或帶出夥伴";
  } else {
    if (
      g.trip.chapter &&
      g.story.getAllies(g).filter((b) => b !== a && assigned(b)).length >= 2
    )
      return "最多兩隻外出，先送夥伴回家";
    if (
      (a.command === "home" ||
        order === "follow" ||
        order === "search" ||
        order === "guard") &&
      a.room !== g.local
    )
      return "回到牠身邊才能召回";
  }
  if (order === "search" || order === "guard") {
    if (
      a.energy < 18 ||
      a.hp < 35 ||
      a.hunger >= 95 ||
      a.thirst >= 95 ||
      a.fear >= 75
    )
      return "先補充食水、安撫或治傷";
    if (order === "search") {
      const site = g.room ?? g.door;
      if (!site || !site.id || g.trip.book.below)
        return "在街道門前或其他建築內搜尋";
      if (g.trails.includes(site.id)) return "這一帶的線索已找過了";
      a.scout = site.id;
    }
  }
  return "";
}
export function investigate(g: Game, a: Animal) {
  const site = g.blocks[a.scout];
  if (
    !site ||
    g.trails.includes(a.scout) ||
    a.room !== g.local ||
    (g.room && site !== g.room)
  ) {
    a.command = "follow";
    a.scout = -1;
    return;
  }
  const spot = g.room ? { x: 0, z: 1.4 } : site.door;
  if (distance(a, spot) > 0.5) {
    const pace =
      (role(a) === "追蹤" ? 4 : 2.45) +
      (a.personality === "好奇" ? 1 : 0) -
      (a.personality === "慵懶" ? 0.6 : 0);
    a.goal = "Run";
    steer(a, spot, pace, g.blocks, g.room);
    a.energy = clamp(a.energy - 0.04);
    return;
  }
  a.command = "follow";
  a.scout = -1;
  a.speed = 0;
  a.goal = a.breed === 8 ? "Look" : "Bark";
  a.until = g.time + 1.2;
  const item =
    role(a) === "鑽探"
      ? 7
      : site.house
        ? 8
        : [5, 10, 6, 0][(site.id + g.seed) % 4];
  if (!g.pack.add(item)) return g.say("牠找到一袋東西，先整理背包再搜尋");
  let count = 1;
  if ((role(a) === "拾回" || a.attachment >= 85) && g.pack.add(item)) count++;
  g.trails.push(site.id);
  site.seen = true;
  a.energy = clamp(a.energy - (a.personality === "慵懶" ? 8 : 14));
  a.attachment = clamp(a.attachment + 6);
  remember(a, "帶回" + items[item][0]);
  g.trip.record(
    g,
    "trail" + a.id,
    a.name + " 走進暗處，回來時嘴裡叼著一個布袋。我第一次明白牠也在照顧我。",
    site.name,
  );
  g.say(a.name + " 在" + site.name + "找到 " + items[item][0] + " × " + count);
}
export function intercept(g: Game, enemy: Animal) {
  const a = g.near.find(
    (b) =>
      b.command === "guard" &&
      b.hp >= 35 &&
      b.fear < 75 &&
      b.energy >= 18 &&
      b.until <= g.time &&
      distance(b, g.p) < 3 &&
      g.clear(b, enemy),
  );
  if (!a) return 1;
  const reduction = strength(a);
  a.hp = clamp(a.hp - (role(a) === "護衛" ? 13 : 23));
  a.energy = clamp(a.energy - 18);
  a.fear = clamp(a.fear + 25);
  a.attachment = clamp(a.attachment + 4);
  a.goal = "Hurt";
  a.until = g.time + 1.2;
  a.speed = 0;
  if (a.hp < 35 || a.energy < 18 || a.fear >= 75) a.command = "follow";
  remember(a, "擋下撲擊");
  g.trip.record(
    g,
    "guard" + a.id,
    a.name + " 擋在我和牠之間。從那天起，背包裡總給繃帶留一個位置。",
  );
  g.say(a.name + " 擋下部分攻擊，牠受傷了！");
  return 1 - reduction;
}
// Both callers check reach and visibility. Water is care, not a story meal.
export function giveWater(g: Game, a: Animal) {
  if (a.stage === "Changing" || a.stage === "Transformed")
    return g.say("快逃！");
  if (a.until > g.time) return g.say("等牠完成動作");
  if (a.thirst <= 0) return g.say(a.name + " 現在不渴");
  if (!g.pack.take(waterId)) return g.say("需要飲用水，可到超市或寵物店購買");
  a.thirst = 0;
  a.energy = clamp(a.energy + 22);
  a.attachment = clamp(a.attachment + 4);
  a.speed = 0;
  a.goal = "Drink";
  a.until = g.time + 2.1;
  a.decide = a.until;
  remember(a, "補水");
  g.say(a.name + " 低下頭喝水了");
}
export function care(g: Game, a: Animal, id: number) {
  if (
    g.panel !== "夥伴" ||
    !a.command ||
    a.hp <= 0 ||
    !g.near.includes(a) ||
    !g.clear(a, g.p) ||
    distance(a, g.p) > 4
  )
    return g.say("靠近夥伴再照護");
  if (id === waterId) return giveWater(g, a);
  if (id === 8 && a.hp < 100) {
    if (!g.pack.take(8)) return g.say("需要醫藥箱");
    a.hp = clamp(a.hp + 55);
    a.fear = clamp(a.fear - 25);
    remember(a, "包紮");
  } else return g.say("現在不需要");
  a.attachment = clamp(a.attachment + 4);
  g.say(a.name + " 靠在你身邊。");
}
export function relationship(g: Game, a: Animal) {
  if (
    a.attachment >= 65 &&
    a.command &&
    g.trip.record(
      g,
      "bond" + a.id,
      a.name + " 曾經會被樓梯間的腳步聲嚇醒。今天牠只聽了一下，就認出那是我。",
    )
  ) {
    remember(a, "認得腳步");
    a.fear = 0;
    a.trust = clamp(a.trust + 8);
  }
}
