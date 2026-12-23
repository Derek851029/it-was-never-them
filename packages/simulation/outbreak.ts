import { Animal, approach, line } from "../ai";
import { distance, clamp } from "../shared";
import type { Game } from "./index";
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
  if (a.stage === "Symptomatic") return "叫聲拖著低沉的回音";
  if (changing(a) || !a.level || !g.fed.size) return "";
  const period = 4 + a.level * 2;
  if (
    (a.level > 1 &&
      a.visits < Math.min(2, a.level - 1) &&
      (g.time + a.id) % period > Math.max(2, 5 - g.config.difficulty)) ||
    (a.level === 1 && a.visits === 0 && (g.time + a.id) % period > 4)
  )
    return "";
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
    a.goal = "蛻變";
    a.speed = 0;
    a.until = a.next;
    const owner = g.people.find((n) => n.id === a.room);
    if (owner) owner.away = true;
  }
}
export function reveal(g: Game, a: Animal) {
  if (!a.level || changing(a)) return;
  a.source = a.id;
  g.discovered.add(a.id);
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
    if (!g.room && distance(g.p, house.door) < 17) continue;
    Object.assign(a, house.door, {
      room: -1,
      anchor: { ...house.door },
      hit: 0,
      search: 0,
      goal: "搜索",
    });
    streetCount++;
    g.broadcast.unshift(
      g.clock + "　" + house.zone + " 有居民通報街上傳來異響。",
    );
    g.say(g.broadcast[0]);
  }
  const sources = g.pets.filter((a) => a.hp > 0 && (a.level || changing(a)));
  for (const a of g.pets) {
    if (
      a.immune &&
      sources.some(
        (b) =>
          a.room === b.room &&
          distance(a, b) < rate.contact &&
          line(a, b, (p) => g.freeAt(p, a.room)),
      ) &&
      !a.memory.includes("無症狀")
    ) {
      a.memory.push("無症狀");
      if (g.notes["A" + a.id])
        g.notes["A" + a.id].history.unshift(
          g.clock + "　近距離接觸後，呼吸依舊平穩。",
        );
    }
    if (a.immune || a.level || a.hp <= 0 || a.stage === "Transformed") continue;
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
    const source = sources.find(
      (b) =>
        a.room === b.room &&
        distance(a, b) <= rate.contact &&
        line(a, b, (p) => g.freeAt(p, a.room)),
    );
    if (!source) continue;
    a.exposure += g.config.difficulty;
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
export function hunt(g: Game, a: Animal) {
  const t = g.time,
    d = distance(a, g.p),
    clear = line(a, g.p, (p) => g.walkable(p.x, p.z));
  a.speed = 0;
  if (a.stage === "Changing") return true;
  if (a.stage !== "Transformed") {
    if (anomaly(g, a) && a.level) {
      a.goal = a.level === 4 && g.p.noise ? "Walk" : "Look";
      if (a.level === 4) a.speed = g.p.noise;
      a.yaw = Math.atan2(g.p.x - a.x, g.p.z - a.z);
      return true;
    }
    if (g.near.some((b) => changing(b) && distance(a, b) < 4)) a.fear = 60;
    return false;
  }
  if (a.stun > t) {
    a.goal = "Hurt";
    a.hit = 0;
    return true;
  }
  if (a.hit) {
    if (t >= a.hit) {
      if (d < 1.85 && clear) {
        g.p.hp = clamp(g.p.hp - 42 * g.config.difficulty);
        g.say("受到撕咬　快離開！");
        g.wound = t + 0.6;
      }
      a.hit = 0;
      a.stun = t + 0.85;
    }
    return true;
  }
  const range =
    (g.weather === "霧" ? 6 : 11) * (g.hour >= 19 || g.hour < 6 ? 1.5 : 1);
  if (clear && d < range * g.p.visibility + g.p.noise + 2) {
    a.last = { x: g.p.x, z: g.p.z };
    a.search = t + 5;
  }
  if (clear && d < 1.35) {
    a.goal = "撲擊";
    a.hit = t + 0.66;
    return true;
  }
  a.goal = a.search <= t ? "撤退" : d > range || !clear ? "搜索" : "追獵";
  a.speed = a.goal === "追獵" ? 3.3 + 0.55 * g.config.difficulty : 1.8;
  a.yaw = approach(
    a,
    a.search > t ? a.last : a.anchor,
    a.speed * 0.1,
    g.blocks,
    g.room,
  );
  return true;
}
