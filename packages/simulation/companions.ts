import { active, investigate, alertRange } from "./team";
import type { Game } from "./index";
import { type Animal, steer, face, remember } from "../ai";
import { changing } from "./outbreak";
import { distance, clamp, type Point } from "../shared";
function occupied(g: Game, a: Animal, spot: Point, room: number) {
  return g.pets.some(
    (b) => b !== a && b.hp > 0 && b.room === room && distance(b, spot) < 0.72,
  );
}
// Assign a free floor position, independent of breed or entity id. A cancelled
// trip does not reserve a bed. The same spot stays reserved while en route.
export function berth(g: Game, a: Animal) {
  for (const x of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5])
    for (const z of [0, 1.04, -1.04, 2.08, -2.08, 3.12, 4.16]) {
      const spot = { x, z };
      if (!g.freeAt(spot, 0) || occupied(g, a, spot, 0)) continue;
      if (
        !g.pets.some(
          (b) =>
            b !== a &&
            b.command === "returning" &&
            b.berth &&
            distance(b.berth, spot) < 0.9,
        )
      )
        return spot;
    }
}
// A portal links two coordinate systems. An order never repositions an
// animal until its own simulation reaches the appropriate door.
export function journey(g: Game, a: Animal) {
  if (a.hp <= 0 || changing(a) || a.until > g.time) return;
  const home = a.command === "returning",
    room = g.blocks[a.room],
    to = home ? 0 : g.local;
  if (!home && a.room === to) {
    if (distance(a, g.p) >= 22) companion(g, a);
    return;
  }
  const docking = home && a.room === 0;
  const dest = docking
    ? (a.berth ??= berth(g, a))
    : room
      ? { x: 0, z: -5.32 }
      : g.blocks[to].door;
  if (!dest) return;
  if (distance(a, dest) > (docking ? 0.048 : 0.32)) {
    a.goal = "Run";
    steer(a, dest, room ? 2.1 : home ? 3.8 : 6.4, g.blocks, room);
    return;
  }
  a.speed = 0;
  if (docking) {
    a.command = "home";
    a.goal = "Sleep";
    remember(a, "平安到家");
    g.trip.complete(g, "shelter", g.blocks[0].name);
    g.broadcast.unshift(g.clock + "　" + a.name + " 回到住所了。");
    g.say(g.broadcast[0]);
  } else {
    const next = room ? -1 : to;
    const origin = room ? room.door : { x: 0, z: -5.17 };
    const offset = room && !home ? -room.dir * 0.88 : 0;
    const arrival = [0, -0.84, 0.84, -1.68, 1.68]
      .map((dx) => ({ x: origin.x + dx, z: origin.z + offset }))
      .find((p) => g.freeAt(p, next) && !occupied(g, a, p, next));
    if (!arrival) return;
    Object.assign(a, arrival, { room: next });
  }
  a.anchor = { x: a.x, z: a.z };
}

function position(g: Game, a: Animal) {
  const followers = g.pets.filter(
    (b) => active(b) && b.room === g.local && b.hp > 0,
  );
  const index = followers.indexOf(a);
  // Fan out in staggered rows, rotating with the camera. Try the other
  // side of the doorway if a wall obstructs the preferred position.
  for (const n of [index, index ^ 1, index + 2, index + 3]) {
    const lane = n % 2 ? -0.69 : 0.69,
      back = 0.73 + Math.floor(n / 2) * 0.93;
    const slot = {
      x: g.p.x + Math.cos(g.p.yaw) * lane - Math.sin(g.p.yaw) * back,
      z: g.p.z - Math.sin(g.p.yaw) * lane - Math.cos(g.p.yaw) * back,
    };
    if (
      g.freeAt(slot, g.local) &&
      g.clear(slot, g.p) &&
      !occupied(g, a, slot, g.local)
    )
      return { slot, group: followers.length > 1 };
  }
  return { slot: g.p, group: false };
}
export function companion(g: Game, a: Animal) {
  if (!a.command || changing(a)) return false;
  if (a.command === "returning" || a.until > g.time) return true;
  if (a.command === "search") {
    investigate(g, a);
    return true;
  }
  if (!active(a)) {
    a.speed = 0;
    a.goal = a.command === "wait" ? "Sit" : "Sleep";
    a.energy = clamp(a.energy + 0.13);
    return true;
  }
  const near = g.near,
    danger = near.find(
      (b) =>
        b !== a &&
        (changing(b) ||
          g.clue(b) ||
          (a.command === "guard" &&
            (b.stage === "Symptomatic" || b.stage === "Incubating"))) &&
        distance(a, b) < alertRange(a) &&
        g.clear(a, b),
    );
  const d = distance(a, g.p);
  if (danger && g.time >= a.alertAt) {
    a.alertAt = g.time + 12;
    remember(a, "示警");
    a.fear = clamp(
      a.fear + (a.personality === "膽小" ? 25 : a.command === "guard" ? 7 : 14),
    );
    g.trip.record(
      g,
      "alert" + a.id,
      a.name + " 停在門邊不肯前進。我記住了牠發出警告時的樣子。",
    );
    if (g.notice <= g.time) g.say(a.name + " 盯著一個方向，急促地叫了兩聲。");
  }
  const { slot, group } = position(g, a);
  if ((group ? distance(a, slot) < 0.18 : d < 1.55) && g.clear(a, g.p)) {
    a.goal = danger ? "Bark" : "Interact";
    a.speed = 0;
    const look = danger ?? g.p;
    face(a, Math.atan2(look.x - a.x, look.z - a.z));
    return true;
  }
  const before = { x: a.x, z: a.z };
  a.goal = danger ? "Run" : "Follow";
  const pace =
    a.hp < 35 || a.energy < 10 || a.hunger === 100 || a.thirst === 100
      ? 2.4
      : 6.65;
  steer(a, slot, clamp((d - 1) * 2.35, 1.3, pace), g.blocks, g.room);
  for (const b of near) {
    if (b === a || !b.command || distance(b, a) >= 0.67) continue;
    const away = Math.atan2(a.x - b.x, a.z - b.z);
    const open = {
      x: b.x + Math.sin(away) * 0.68,
      z: b.z + Math.cos(away) * 0.68,
    };
    if (
      g.freeAt(open, g.local) &&
      g.clear(before, open) &&
      distance(open, before) < 0.7
    )
      Object.assign(a, open);
    else if (distance(before, b) > distance(a, b)) Object.assign(a, before);
  }
  a.speed = distance(a, before) * 10;
  a.energy = clamp(a.energy - a.speed * 0.004);
  return true;
}
