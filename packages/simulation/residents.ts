import type { Game } from "./index";
import type { Person } from "../ai";
import { dialogue } from "../content";
import { clamp } from "../shared";
export type Conversation = {
  speaker: number;
  day: number;
  time: string;
  place: string;
  text: string;
};
export const conversationLimit = 128;

export function talk(g: Game, n: Person) {
  if (g.time < n.talkingUntil) return;
  n.relation++;
  n.alert = clamp(n.alert - 20);
  n.talkingUntil = g.time + 3.5;
  function speak(place: string, text: string) {
    g.conversations.unshift({
      speaker: n.id,
      day: g.date,
      time: g.clock,
      place,
      text,
    });
    if (g.conversations.length > conversationLimit) g.conversations.pop();
    g.say(text);
  }
  if (
    g.trip.has("camp") &&
    !g.room &&
    Math.hypot(
      g.p.x - g.trip.address(g, "停車場").x,
      g.p.z - g.trip.address(g, "停車場").z,
    ) < 6
  ) {
    const msg =
      n.title +
      " · " +
      (n === g.people[0]
        ? g.trip.book.decision === "warn"
          ? "阿禾說，船上的收音機也會回話。"
          : "有人用阿禾的聲音求救。我不敢開門。"
        : "多虧你找到那道夾層。先拿水，沿路別開著燈。");
    if (
      g.trip.record(
        g,
        "talk-camp-" + n.id,
        msg,
        g.trip.address(g, "停車場").name + " 營地",
      ) &&
      n !== g.people[0] &&
      !g.pack.add(5)
    )
      g.story.storage[5]++;
    return speak(g.trip.address(g, "停車場").name + " 營地", msg);
  }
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
  speak(b.name + (g.room ? "" : " 門外"), n.title + " · " + quote);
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
