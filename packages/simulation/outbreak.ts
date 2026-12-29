import { intercept } from "./team";
import { Animal, approach, remember, face } from "../ai";
import { distance, clamp } from "../shared";
import type { Game } from "./index";
import type { Building } from "../world";
import type { Stage } from "../ai";
export const changing = (a: Animal) =>
  a.stage === "Changing" || a.stage === "Transformed";
export const rate = {
  contact: 2.7,
  threshold: 6,
  chance: 0.68,
  incubation: 34,
  symptoms: 25,
  reveal: 3.8,
};
export function anomaly(g: Game, a: Animal) {
  if (g.trip.chapter === 1) return "";
  if (a.stage === "Incubating" && a.next - g.time < 12 && g.time % 6 < 2)
    return "呼吸忽快忽慢";
  if (a.stage === "Symptomatic")
    return a.next - g.time < 10
      ? "前肢開始抽搐，叫聲像從牆裡傳出"
      : "叫聲拖著低沉的回音";
  if (changing(a) || !a.level || !g.fed.size || a.room !== g.local) return "";
  const natural =
    a.visits > 0 &&
    a.level <= 2 &&
    (g.time + a.id) % (10 + a.level * 3) < 2.8 - g.config.difficulty * 0.4;
  if (!natural && a.clueUntil <= g.time) return "";
  return [
    "",
    "頭轉到了不可能的角度",
    "沒有呼吸，卻傳來兩種叫聲",
    "瞳孔泛光，關節突然反折",
    "牠在重複你先前的腳步",
  ][a.level];
}
function transition(g: Game, a: Animal, stage: Stage, duration: number) {
  a.stage = stage;
  a.next = g.time + duration;
  g.events.push({ at: g.time, id: a.id, source: a.source, stage });
  if (stage === "Changing") {
    a.command = "";
    a.scout = -1;
    a.berth = undefined;
    a.hit = 0;
    a.goal = "蛻變";
    a.speed = 0;
    a.until = a.next;
    const owner = g.people.find((n) => n.id === a.room);
    if (owner) {
      owner.away = true;
      owner.evacuatedAt = g.time;
      if (owner.relation > 0)
        g.broadcast.unshift(g.clock + "　" + owner.title + " 的門再也沒開過。");
    }
  }
}
export function reveal(g: Game, a: Animal) {
  if (
    !g.trip.unlocked ||
    !a.level ||
    a.immune ||
    a.stage === "Immune" ||
    a.hp <= 0 ||
    changing(a)
  )
    return;
  a.source = a.id;
  g.discovered.add(a.id);
  if (!g.trip.chapter) g.trip.complete(g, "breach");
  g.trip.update(g);
  g.director.danger(g.time);
  transition(g, a, "Changing", rate.reveal);
  g.say("牠的背脊裂開了！　Q 離開　Shift 跑");
}
export function spread(g: Game) {
  if (!g.discovered.size) return;
  if (!g.evacuated && g.story.phase(g) >= 3) {
    g.evacuated = true;
    g.say("廣播響起，居民正撤離。店面可用 L 搜集物資。");
  }
  // Once a secondary case has finished changing, let it leave via its own
  // doorway only while both sides of the threshold are out of view.
  let streetCount = g.pets.filter(
    (a) => a.room === -1 && a.hp > 0 && changing(a),
  ).length;
  for (const a of g.pets) {
    if (!g.story.level || streetCount >= 3) break;
    const house = g.blocks[a.room];
    if (
      !house?.house ||
      a.level ||
      a.hp <= 0 ||
      a.stage !== "Transformed" ||
      g.time < a.next + 24 ||
      g.local === a.room
    )
      continue;
    if (!g.room && distance(g.p, house.door) < 23) continue;
    Object.assign(a, house.door, {
      room: -1,
      anchor: { ...house.door },
      leaveAt: 0,
      hit: 0,
      search: 0,
      goal: "搜索",
    });
    leaveDoor(g, a, house);
    streetCount++;
    g.broadcast.unshift(
      g.clock + "　" + house.zone + " 有居民通報街上傳來異響。",
    );
    g.say(g.broadcast[0]);
  }
  const sources = g.pets.filter((a) => a.hp > 0 && (a.level || changing(a)));
  const rooms = new Map<number, Animal[]>();
  for (const source of sources) {
    const group = rooms.get(source.room);
    if (group) group.push(source);
    else rooms.set(source.room, [source]);
  }
  for (const a of g.pets) {
    const local = rooms.get(a.room);
    if (
      a.immune &&
      local?.some(
        (b) =>
          a.room === b.room &&
          distance(a, b) < rate.contact &&
          g.clear(a, b, a.room),
      ) &&
      !a.memory.includes("無症狀")
    ) {
      remember(a, "無症狀");
      if (g.notes["A" + a.id])
        g.notes["A" + a.id].history.unshift(
          g.clock + "　近距離接觸後，呼吸依舊平穩。",
        );
    }
    if (
      a.immune ||
      a.stage === "Immune" ||
      a.level ||
      a.hp <= 0 ||
      a.stage === "Transformed"
    )
      continue;
    if (a.stage === "Changing") {
      if (a.next <= g.time) transition(g, a, "Transformed", 0);
      continue;
    }
    if (a.stage === "Incubating" || a.stage === "Symptomatic") {
      if (a.next <= g.time) {
        if (a.stage === "Incubating")
          transition(g, a, "Symptomatic", rate.symptoms);
        else transition(g, a, "Changing", rate.reveal);
      }
      continue;
    }
    // Isolation blocks new close contacts. An existing infection still runs.
    if (a.room === 0 && g.refuge.has("scanner")) {
      a.exposure = Math.max(0, a.exposure - 1);
      continue;
    }
    const source = local?.find(
      (b) =>
        a.room === b.room &&
        distance(a, b) <= rate.contact &&
        g.clear(a, b, a.room),
    );
    if (!source) {
      a.exposure = Math.max(0, a.exposure - 0.5);
      continue;
    }
    if (a.source !== source.id) a.exposure = 0;
    const dose = g.config.difficulty * g.streets.factor(g, a);
    if (!a.exposure || a.exposure + dose >= rate.threshold)
      g.contacts.push({
        id: a.id,
        source: source.id,
        room: a.room,
        distance: distance(a, source),
        at: g.time,
      });
    if (g.contacts.length > 512) g.contacts.shift();
    a.exposure += dose;
    a.source = source.id;
    if (a.stage === "Healthy") transition(g, a, "Exposed", 0);
    if (a.exposure >= rate.threshold) {
      a.exposure = 0;
      if (g.r() < rate.chance)
        transition(g, a, "Incubating", rate.incubation + g.r() * 15);
    }
  }
  for (const a of sources)
    if (a.level && a.stage === "Changing" && a.next <= g.time)
      transition(g, a, "Transformed", 0);
}
// Two paths can converge on the exact same portal or last known position.
// Make room in small, collision-checked steps, keeping the attack wind-up fixed.
function giveSpace(g: Game, a: Animal, near: Animal[]) {
  for (const b of near) {
    if (b === a || b.hp <= 0 || a.room !== b.room || b.stage !== "Transformed")
      continue;
    const d = distance(a, b);
    if (d >= 0.84) continue;
    const angle =
      d < 0.0001
        ? a.id < b.id
          ? -Math.PI / 2
          : Math.PI / 2
        : Math.atan2(a.x - b.x, a.z - b.z);
    const step = Math.min(0.23, 0.84 - d);
    for (const turn of [0, Math.PI / 3, -Math.PI / 3]) {
      const next = {
        x: a.x + Math.sin(angle + turn) * step,
        z: a.z + Math.cos(angle + turn) * step,
      };
      if (
        g.freeAt(next, a.room) &&
        g.clear(a, next, a.room) &&
        distance(next, b) > d
      ) {
        Object.assign(a, next);
        return;
      }
    }
  }
}
// Keep the infection origin (anchor) intact. A hunter that lost its prey at
// a threshold must see it again before footfalls can redirect it.
const entry = { x: 0, z: -4 };
export function leaveDoor(g: Game, a: Animal, door: Building) {
  a.hit = 0;
  if (a.leaveAt) return;
  const street = a.room === -1;
  if (
    distance(a, street ? door.door : entry) > (street ? 8 : 3.2) &&
    a.search <= g.time
  )
    return;
  a.search = 0;
  a.leaveAt = g.time + 3;
  a.speed = 0;
  a.goal = "搜索";
  const side = a.id % 2 ? 1 : -1;
  if (street) {
    // The middle of the cross street stays clear of both rows of doors.
    const offset = side * (8 + (a.id % 3));
    a.destination = {
      x: door.x + (Math.abs(door.x + offset) < 46 ? offset : -offset),
      z: door.door.z - door.dir * 4.35,
    };
  } else a.destination = { x: side * 0.5, z: 1.35 };
}

function withdraw(g: Game, a: Animal) {
  a.speed = 0;
  if (g.time < a.stun) {
    a.goal = "Hurt";
    return;
  }
  if (g.time < a.leaveAt) {
    a.goal = "搜索";
    return;
  }
  a.goal = "撤退";
  if (distance(a, a.destination) < 0.2) return;
  a.speed = 1.8;
  face(a, approach(a, a.destination, 0.18, g.blocks, g.blocks[a.room]), 0.7);
}

// Also handles a save made before hunters could leave an unloaded doorway.
export function hiddenHunter(g: Game, a: Animal) {
  if (!a.leaveAt) {
    const door = a.room < 0 ? g.room : g.blocks[a.room];
    if (door) leaveDoor(g, a, door);
  }
  if (a.leaveAt) withdraw(g, a);
}

export function hunt(g: Game, a: Animal, near = g.near) {
  const t = g.time,
    transformed = a.stage === "Transformed";
  if (transformed && !a.hit && a.stun <= t) giveSpace(g, a, near);
  const d = distance(a, g.p),
    clear = g.clear(a, g.p);
  if (a.stage === "Changing") {
    a.speed = 0;
    return true;
  }
  if (a.stage !== "Transformed") {
    if (anomaly(g, a) && a.level && clear) {
      a.speed = 0;
      a.goal = a.level === 4 && g.p.noise ? "Walk" : "Look";
      if (a.level === 4) a.speed = g.p.noise;
      a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
      return true;
    }
    if (near.some((b) => changing(b) && distance(a, b) < 4 && g.clear(a, b)))
      a.fear = 60;
    return false;
  }
  a.speed = 0;
  if (a.stun > t) {
    a.goal = "Hurt";
    a.hit = 0;
    return true;
  }
  if (a.hit) {
    if (t >= a.hit) {
      if (d < 1.85 && clear && t >= g.wound && g.p.hp > 0) {
        const damage = intercept(g, a);
        g.p.hp = clamp(g.p.hp - Math.round(42 * g.config.difficulty * damage));
        if (g.p.hp === 0) g.fatalBite = { id: a.id, progress: 0 };
        if (damage === 1) g.say("受到撕咬　快離開！");
        g.wound = t + 0.6;
      }
      a.hit = 0;
      a.stun = t + 0.85;
    }
    return true;
  }
  const range =
    (g.weather === "霧" ? 6 : 11) * (g.hour >= 19 || g.hour < 6 ? 1.5 : 1);
  const facing = Math.cos(Math.atan2(g.p.x - a.x, g.p.z - a.z) - a.yaw);
  const seen =
    clear &&
    (!a.leaveAt || facing > -0.12) &&
    (d < 2.8 || ((facing > -0.12 || g.p.lamp) && d < range * g.p.visibility));
  const heard =
    g.p.noise > 1.8 &&
    d < g.p.noise * (clear ? 2.4 : 1.1) * (g.weather === "雨" ? 0.74 : 1);
  if (!seen && !a.leaveAt) {
    const door = g.room
      ? distance(a, entry) <= 3.2
        ? g.room
        : undefined
      : g.blocks.find((b) => !b.out && distance(a, b.door) < 2.65);
    if (door) leaveDoor(g, a, door);
  }
  if (!seen && a.leaveAt) {
    withdraw(g, a);
    return true;
  }
  if (seen) {
    a.leaveAt = 0;
    a.last = { x: g.p.x, z: g.p.z };
    a.search = t + 5;
  } else if (heard && a.listen <= t) {
    // Occluded footfalls locate a patch of floor, never an exact target.
    const sound = {
      x: Math.round(g.p.x / 2) * 2 + 0.31,
      z: Math.round(g.p.z / 2) * 2 - 0.23,
    };
    if (g.freeAt(sound, a.room)) a.last = sound;
    else a.last = { x: a.x, z: a.z };
    a.listen = t + 1.25;
    a.search = t + 3;
  }
  if (clear && d < 1.35) {
    a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
    a.goal = "撲擊";
    a.hit = t + 0.66;
    return true;
  }
  a.goal = seen ? "追獵" : a.search > t ? "搜索" : "撤退";
  const goal = a.search > t ? a.last : a.anchor;
  if (distance(a, goal) < 0.23) {
    face(a, a.yaw + (a.goal === "搜索" ? 0.14 : 0.04));
    return true;
  }
  a.speed = a.goal === "追獵" ? 3.3 + 0.55 * g.config.difficulty : 1.8;
  face(
    a,
    approach(
      a,
      a.search > t ? a.last : a.anchor,
      // Stop short of the camera rather than overshooting the bite radius.
      seen ? Math.min(a.speed * 0.1, d - 1.34) : a.speed * 0.1,
      g.blocks,
      g.room,
    ),
    0.7,
  );
  return true;
}
