import type { Game } from "./index";
import type { Person } from "../ai";
import { dialogue } from "../content";
import { clamp } from "../shared";
export function talk(g: Game, n: Person) {
  if (g.time < n.talkingUntil) return;
  n.relation++;
  n.alert = clamp(n.alert - 20);
  n.talkingUntil = g.time + 3.5;
  const b = g.blocks[n.id],
    pet = g.pets[n.animals[0]];
  const remark = pet
    ? pet.name +
      " 喜歡" +
      (pet.prefer === 2 ? "零食" : pet.prefer % 3 === 1 ? "罐頭" : "飼料") +
      "。"
    : "那是以前留下的門牌。";
  const routes = g.pets.filter((a) => a.level && g.blocks[a.home]?.q === 0);
  const lead = routes[((g.seed + n.id) >>> 0) % routes.length];
  const quote =
    g.fed.size && lead && !g.discovered.size
      ? "經過" + g.blocks[lead.home].name + " 時，聽見兩種叫聲。別急著靠近。"
      : n.relation % 2
        ? dialogue[n.id % dialogue.length]
        : b.name + "，" + remark;
  g.say(n.title + " · " + quote);
  if (n.relation === 1)
    g.broadcast.unshift(
      g.clock +
        "　" +
        n.title +
        "（" +
        n.background +
        "）　" +
        b.name +
        " · " +
        remark,
    );
}
export function streetLife(g: Game) {
  for (const n of g.people) {
    if (g.evacuated || n.evacuatedAt >= 0) {
      n.away = true;
      continue;
    }
    const b = g.blocks[n.id];
    if (!b || !g.isOut(n.id)) {
      n.away = false;
      continue;
    }
    n.away = true;
    if (g.time < n.talkingUntil) {
      n.streetMoving = false;
      continue;
    }
    // Walk the front pavement, pause to browse, cross back and stop at home.
    const dir = n.id % 3 === 0 ? -1 : 1;
    const pace = 0.81 + 0.07 * (n.id % 5);
    n.streetTime = (n.streetTime + 0.1 * pace) % 23;
    // Keep the route clock exact. Only project distant positions at 1 Hz.
    if (
      (g.room ||
        Math.abs(g.p.x - b.x) > 26 ||
        Math.abs(g.p.z - n.streetZ) > 23) &&
      (g.tick / 6 + n.id) % 10 !== 0
    )
      continue;
    const t = n.streetTime;
    const progress =
      t < 4 ? t : t < 8 ? 4 : t < 16 ? 12 - t : t < 19 ? -4 : t - 23;
    const x = b.x + dir * progress;
    n.streetMoving = Math.abs(x - n.streetX) > 0.001;
    if (n.streetMoving) n.streetYaw = (Math.sign(x - n.streetX) * Math.PI) / 2;
    n.streetX = x;
    n.state = n.streetMoving
      ? "散步"
      : n.animals.length
        ? "等牠回家"
        : "看告示";
  }
}
