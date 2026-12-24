import type { Game } from "./index";
import { type Animal, steer, face, remember } from "../ai";
import { changing } from "./outbreak";
import { distance, clamp } from "../shared";
export function returning(g: Game, a: Animal) {
  if (a.hp <= 0 || changing(a) || a.until > g.time) return;
  const room = g.blocks[a.room],
    atHome = a.room === 0;
  const dest = atHome
    ? { x: ((a.id % 3) - 1) * 0.75, z: 0 }
    : room
      ? { x: 0, z: -5.32 }
      : g.blocks[0].door;
  if (distance(a, dest) > 0.32) {
    a.goal = "Run";
    steer(a, dest, room ? 2.1 : 3.8, g.blocks, room);
    return;
  }
  a.speed = 0;
  if (atHome) {
    a.command = "home";
    a.goal = "Sleep";
    remember(a, "平安到家");
    g.broadcast.unshift(g.clock + "　" + a.name + " 回到住所了。");
    g.say(g.broadcast[0]);
  } else if (room) {
    Object.assign(a, room.door, { room: -1 });
  } else Object.assign(a, { x: 0, z: -5.25, room: 0 });
  a.anchor = { x: a.x, z: a.z };
}
export function companion(g: Game, a: Animal) {
  if (!a.command || changing(a)) return false;
  if (a.command === "returning" || a.until > g.time) return true;
  if (a.command !== "follow") {
    a.speed = 0;
    a.goal = a.command === "wait" ? "Sit" : "Sleep";
    a.energy = clamp(a.energy + 0.13);
    return true;
  }
  const near = g.near,
    danger = near.find(
      (b) =>
        b !== a &&
        (changing(b) || g.clue(b)) &&
        distance(a, b) < 8 &&
        g.clear(a, b),
    );
  const d = distance(a, g.p);
  if (danger && g.time >= a.alertAt) {
    a.alertAt = g.time + 12;
    remember(a, "示警");
    a.fear = clamp(a.fear + 18);
    if (g.notice <= g.time) g.say(a.name + " 盯著一個方向，急促地叫了兩聲。");
  }
  if (d < 1.55 && g.clear(a, g.p)) {
    a.goal = danger ? "Bark" : "Interact";
    a.speed = 0;
    const look = danger ?? g.p;
    face(a, Math.atan2(look.x - a.x, look.z - a.z));
    return true;
  }
  const side = a.id % 2 ? -1 : 1;
  const slot = {
    x: g.p.x + Math.cos(g.p.yaw) * 0.68 * side - Math.sin(g.p.yaw) * 0.7,
    z: g.p.z - Math.sin(g.p.yaw) * 0.68 * side - Math.cos(g.p.yaw) * 0.7,
  };
  const target = g.freeAt(slot, a.room) && g.clear(slot, g.p) ? slot : g.p;
  a.goal = danger ? "Run" : "Follow";
  steer(a, target, clamp((d - 1) * 2.35, 1.3, 6.65), g.blocks, g.room);
  a.energy = clamp(a.energy - a.speed * 0.004);
  return true;
}
