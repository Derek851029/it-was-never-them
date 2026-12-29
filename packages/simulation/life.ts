import { active, giveWater } from "./team";
import { changing, hiddenHunter } from "./outbreak";
import type { Game } from "./index";
import { Animal, calm, approach, remember } from "../ai";
import { distance, clamp } from "../shared";
import { streetLife, talk } from "./residents";
import { journey } from "./companions";
import { behavior, breeds, waterId } from "../content";
export const thirsty = (a: Animal) => a.thirst >= 65 && !changing(a);
export const bond = (a: Animal) =>
  a.trust >= 80
    ? "親密"
    : a.trust >= 55
      ? "信任"
      : a.trust >= 20
        ? "熟悉"
        : "陌生";
// Both the journal and spatial mixer consume this short-lived event. A
// silent doorway gives no information about the actual household roster.
function listen(g: Game) {
  const door = g.room ? undefined : g.door;
  if (
    g.doorCall &&
    (g.doorCall.room !== door?.id || g.time - g.doorCall.at > 3)
  )
    g.doorCall = undefined;
  if (
    !door?.house ||
    g.time < g.nextDoorCall ||
    g.director.active?.kind === "knock"
  )
    return;
  const period = Math.floor(g.time / 6);
  if (((period + door.id + g.seed) >>> 0) % 3 !== 0) return;
  const caller = g.pets.find(
    (a) =>
      a.room === door.id &&
      a.hp > 0 &&
      !["Sleep", "Eat", "Drink", "蛻變"].includes(a.goal) &&
      a.stage !== "Changing" &&
      a.stage !== "Transformed",
  );
  if (!caller) return;
  g.doorCall = { room: door.id, at: g.time, cat: caller.breed === 8 };
  g.nextDoorCall = g.time + 6;
}
function heard(g: Game, id: number) {
  if (g.room)
    return g.near.some((a) => a.speed > 0 || a.goal === "Bark")
      ? "，附近有動靜"
      : "，四周安靜";
  const event = g.director.active;
  if (event?.kind === "knock" && distance(event, g.blocks[id].door) < 1)
    return "，門後像有椅子在拖動";
  return g.doorCall?.room === id ? "，門後傳來短促的叫聲" : "，四周安靜";
}
export function life(g: Game) {
  const { room, p, time: t, resident: n } = g;
  streetLife(g);
  listen(g);
  // Freeze the visibility list for this tick. A companion that crosses
  // a threshold off-screen gets its next steering step on the next tick.
  const near = g.near;
  for (const a of g.pets) {
    if (a.hp > 0 && a.stage === "Transformed" && !near.includes(a))
      hiddenHunter(g, a);
    if (a.command === "search" && a.room !== g.local) {
      a.command = "follow";
      a.scout = -1;
    }
    if (a.command === "returning" || active(a)) journey(g, a);
  }
  const night = g.hour < 6 || g.hour >= 21;
  if (n) {
    n.away =
      n.evacuatedAt >= 0 ||
      g.evacuated ||
      g.near.some((a) => a.stage === "Changing" || a.stage === "Transformed") ||
      (g.isOut(n.id) && n.alert === 0);
    if (!n.away) {
      n.state = night ? "休息" : n.alert > 36 ? "查看聲音" : "整理房間";
      const d = distance(p, n),
        see =
          d < 5 &&
          g.clear(n, p) &&
          Math.cos(Math.atan2(p.x - n.x, p.z - n.z) - n.eyes) > 0.05;
      const heard = p.noise > d;
      n.alert = clamp(
        n.alert +
          (see || heard
            ? (Number(see) * p.visibility * 1.3 + Number(heard) * 1.3) *
              n.temper *
              (night ? 0.65 : 1)
            : -0.45),
      );
      if (g.time >= n.talkingUntil && (!night || heard || n.alert > 28))
        n.eyes = approach(
          n,
          n.alert > 36
            ? p
            : { x: Math.sin(t * 0.32), z: 1.8 + Math.cos(t * 0.43) * 1.5 },
          0.072,
          g.blocks,
          room,
        );
      if (n.alert >= 100) {
        n.alert = 0;
        n.relation--;
        g.travel();
        g.say("住戶發現了你，這次拜訪已中止。");
        return;
      }
    }
  }
  for (const a of near) {
    if (a.room !== g.local) continue;
    if (g.special(a, near)) continue;
    if (
      g.director.active?.target === a.id &&
      g.director.active.kind === "gaze" &&
      a.until <= t &&
      a.fear <= 0
    ) {
      a.speed = 0;
      a.goal = "Look";
      a.yaw = Math.atan2(p.x - a.x, p.z - a.z);
      continue;
    }
    calm(
      a,
      n,
      p,
      t,
      night,
      g.blocks,
      room,
      near.find(
        (b) => a !== b && b.stage !== "Transformed" && b.stage !== "Changing",
      ),
    );
  }
}
export function note(g: Game, a?: Animal) {
  const b = g.room ?? g.door;
  if (!a && !b) return g.say("靠近動物或門牌再觀察");
  const id = a ? "A" + a.id : "B" + b!.id;
  const where =
    b?.name ?? "街道 " + Math.round(g.p.x) + " / " + Math.round(g.p.z);
  const entry = (g.notes[id] ??= {
    name: a
      ? a.name + " · " + breeds[a.breed] + " · " + a.personality
      : b!.name,
    mark: "未調查",
    history: [],
  });
  if (a) {
    g.focus = a.id;
    const stimulus = g.p.lamp
      ? "光"
      : g.p.noise > 2
        ? "腳步"
        : g.p.low
          ? "低姿"
          : "安靜";
    if (a.stimulus === stimulus && g.time - a.observedAt < 2.5)
      return g.say("反應沒變。試著改變光線、蹲下或移動");
    if (!a.senses.includes(stimulus)) a.senses.push(stimulus);
    if (a.stimulus && stimulus !== a.stimulus && g.fed.size) {
      a.responses = a.senses.length - 1;
      if (a.level && a.responses >= (a.level > 2 ? 2 : 1))
        a.clueUntil = g.time + 3.6;
    }
    a.observedAt = g.time;
    a.stimulus = stimulus;
  }
  const clue = a
    ? g.clue(a) ||
      (a.stimulus === "光" ? "瞇著眼側過頭" : behavior[a.goal] || a.goal)
    : (b!.sign || "門前沒有吊飾") + heard(g, b!.id);
  entry.history.unshift(
    g.clock + " " + where + (a ? " · " + a.stimulus : "") + "　" + clue,
  );
  entry.history.length = Math.min(32, entry.history.length);
  if (a) {
    if (g.clue(a) && a.responses > 0) a.oddSeen = true;
    a.visits++;
    if (!a.memory.includes("被觀察")) a.memory.push("被觀察");
  }
  const subject = a ?? b?.door;
  if (subject) {
    const angle = Math.atan2(subject.x - g.p.x, subject.z - g.p.z) - g.p.yaw;
    if (Math.cos(angle) > 0.83) g.photograph(id);
  }
  g.say("已記錄　" + clue + (a && thirsty(a) ? "　牠口渴了" : ""));
}
export function interact(g: Game, key: string) {
  const a = g.target,
    p = g.p,
    n = g.resident;
  if (key === "e" && !g.room && !g.door && g.neighbor) {
    return talk(g, g.neighbor);
  }
  if (key === "r") return note(g, !g.room && g.door?.house ? undefined : a);
  if (key === "e" && g.room) {
    if (g.room.store) {
      if (g.open) {
        g.message = "";
        g.notice = 0;
        g.panel = "商店";
      } else g.say(g.shopStatus);
    } else if (n && !n.away && distance(n, p) < 3) {
      talk(g, n);
    } else g.say("R 觀察周圍　Q 回到街道");
  }
  if (!a || !["g", "h"].includes(key)) return;
  if (a.stage === "Changing" || a.stage === "Transformed")
    return g.say("快逃！");
  if (!a.visits) return g.say("先按 R 觀察牠的反應");
  if (key === "g" && g.pack.selected === waterId) return giveWater(g, a);
  if (a.until > g.time) return g.say("等牠完成動作");
  if (a.home >= 0 && !g.fed.size) return g.say("先和街坊熟悉的動物建立信任");
  if (a.home >= 0 && !a.responses && !a.trust)
    return g.say("先比較光線或腳步改變後的反應");
  if (key === "h") {
    if (g.time - a.lastPat < 22) return g.say("牠想自己待一會兒");

    if (!a.trust) return g.say("先餵一點食物吧");
    a.lastPat = g.time;
    a.trust = clamp(a.trust + (a.trust < 45 ? 7 : 3));
    remember(a, "撫摸");
    a.attachment = clamp(a.attachment + 6);
    a.fear = clamp(a.fear - 15);
    a.goal = "Interact";
    a.until = g.time + 2;
    return g.say("牠蹭了蹭你的手");
  }
  const bag = g.pack,
    id = bag.selected;
  if (id > 4 || id >= 3 !== (a.breed === 8)) {
    a.goal = "Look";
    return g.say("食物不合適，牠退開了");
  }
  if (a.hunger < 8 || (a.personality === "膽小" && p.noise > 2))
    return g.say("牠現在不想吃");
  if (a.level && (!a.oddSeen || !g.trip.unlocked)) {
    a.goal = "Look";
    return g.say("牠現在不想吃");
  }
  if (!bag.take(id)) return g.say("食物不足，商店可購買，公園按 L 可取飼料");
  a.meals++;
  a.hunger = clamp(a.hunger - 21);
  a.trust = clamp(
    a.trust +
      (a.meals > 3 ? 5 : 22) +
      Number(a.prefer === id) * 11 +
      Number(a.personality === "親人") * 6,
  );
  remember(a, "餵食");
  a.attachment = clamp(a.attachment + 14 + Number(a.prefer === id) * 7);
  a.goal = "Eat";
  a.until = g.time + 2.1;
  g.fed.add(a.id);
  g.trip.complete(g, "feed");
  g.say(a.name + " 低下頭吃了起來　" + bond(a) + " " + a.trust);
  g.afterMeal(a);
}
