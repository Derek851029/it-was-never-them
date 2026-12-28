import { z } from "zod";
import { clamp } from "../shared";
import { items } from "../content";
import type { Game } from "./index";
export const stations = {
  bench: [10, "工作台", "每份鋁材能裝填三枚共振彈，能用水和鋁材製作醫藥箱"],
  beds: [10, "軟墊床位", "多安置兩隻夥伴，休息時降低恐懼"],
  clinic: [8, "照護區", "包紮恢復更多生命，每十秒照看受傷的夥伴"],
  wall: [10, "防風閘", "阻擋拍門危機，保護休息區與照明"],
  lamp: [7, "蓄電照明", "照亮室內，回家自動充電並防止斷電"],
  radio: [7, "雙向電台", "聽取各里威脅情報，指引失散的街坊回家"],
  scanner: [
    10,
    "隔離感測器",
    "需要晶體校準。偵測到感染時自動隔離，減少同室傳播",
  ],
} as const;
export type Station = keyof typeof stations;
const keys = Object.keys(stations) as Station[];
export const refugeSchema = z.object({
  installed: z
    .array(z.enum(keys))
    .max(keys.length)
    .refine((xs) => new Set(xs).size === xs.length)
    .default([]),
  crisis: z.enum(["", "拍門", "斷電"]).default(""),
  incidents: z
    .array(z.enum(["拍門", "斷電"]))
    .max(2)
    .default([]),
  delivery: z.int().nonnegative().default(0),
  alerted: z.boolean().default(false),
});
export class Refuge {
  state = refugeSchema.parse({});
  has(k: Station) {
    return this.state.installed.includes(k);
  }
  get signature() {
    return this.state.installed.reduce(
      (mask, k) => mask | (1 << keys.indexOf(k)),
      0,
    );
  }
  grade(g: Game) {
    return g.story.level === 2 && this.state.installed.length >= 4
      ? 3
      : g.story.level;
  }
  available(g: Game, i: number) {
    return g.story.storage[i] + g.pack.bag[i];
  }
  private spend(g: Game, i: number) {
    if (g.story.storage[i]) g.story.storage[i]--;
    else g.pack.take(i);
  }
  private atBase(g: Game) {
    return !g.end && g.local === 0 && g.panel === "住所" && g.story.level > 0;
  }
  build(g: Game, k: Station) {
    if (!this.atBase(g) || this.has(k) || !keys.includes(k)) return;
    const [material, name] = stations[k];
    if (k === "scanner" && g.trip.book.receiver < 2)
      return g.say("先用鹽晶完成校準");
    if (!this.available(g, 9)) return g.say("五金行能找到工具箱");
    if (!this.available(g, material))
      return g.say("還需要一份" + items[material][0]);
    this.spend(g, material);
    this.state.installed.push(k);
    if (k === "lamp") g.pack.charge = 100;
    if (
      (k === "wall" && this.state.crisis === "拍門") ||
      (k === "lamp" && this.state.crisis === "斷電")
    )
      this.resolve(g);
    g.trip.record(
      g,
      "build-" + k,
      "住所添了" + name + "。" + stations[k][2] + "。",
    );
    g.say("已安裝" + name);
  }
  craft(g: Game) {
    if (!this.atBase(g) || !this.has("bench")) return;
    if (!this.available(g, 5) || !this.available(g, 10))
      return g.say("需要飲用水和鋁材各一份");
    this.spend(g, 5);
    this.spend(g, 10);
    g.story.storage[8]++;
    g.say("醫藥箱已放入物資櫃");
  }
  arrive(g: Game) {
    if (!g.story.level || g.local !== 0) return;
    if (this.has("lamp")) g.pack.charge = 100;
    if (!g.trip.chapter || !g.trip.has("camp") || this.state.crisis) return;
    const event = this.state.incidents.includes("拍門")
      ? g.trip.has("origin")
        ? "斷電"
        : null
      : "拍門";
    if (!event || this.state.incidents.includes(event)) return;
    this.state.incidents.push(event);
    if (event === "拍門") {
      // On this arrival the player has just turned back to latch the door.
      g.p.yaw = Math.PI;
      g.knock("echo");
    }
    const held = this.has(event === "拍門" ? "wall" : "lamp");
    if (!held) {
      this.state.crisis = event;
      if (event === "拍門")
        for (const a of g.story.sheltered(g)) {
          a.fear = clamp(a.fear + 36);
          a.hp = clamp(a.hp - 8, 1);
        }
      else g.pack.charge = Math.min(g.pack.charge, 15);
    }
    g.trip.record(
      g,
      "alarm-" + event,
      (event === "拍門"
        ? "門縫下露出狗爪。兩下快，一下慢。牠學會了我的敲門聲。"
        : "走廊的燈一盞盞熄了。") +
        (held ? "加裝的設備撐住了。" : "住所發生" + event + "，按 E 整修。"),
    );
  }
  reply(g: Game) {
    return g.trip.book.log.find(
      (e) => e.id === "door-reply-tap" || e.id === "door-reply-wait",
    );
  }
  answer(g: Game, tap: boolean) {
    if (!this.atBase(g) || !g.trip.has("alarm-拍門") || this.reply(g)) return;
    const companion = g.story.sheltered(g)[0];
    const text = tap
      ? "我故意多敲了一下。門外的爪子也多敲了一下。走廊盡頭，又有一扇門跟著敲。"
      : (companion
          ? companion.name + "把鼻尖貼在我手心。"
          : "我把手收回袖子裡。") +
        "我沒出聲。門外那隻狗等不到回答，低聲喊出了我的名字。";
    g.trip.record(g, tap ? "door-reply-tap" : "door-reply-wait", text);
    if (tap) g.knock("reply");
    else g.knocking = undefined;
  }
  resolve(g: Game) {
    if (!this.atBase(g) || !this.state.crisis) return;
    const event = this.state.crisis;
    this.state.crisis = "";
    if (event === "拍門") {
      g.p.stamina = clamp(g.p.stamina - 35);
      for (const a of g.story.sheltered(g)) a.fear = clamp(a.fear - 22);
    } else {
      g.pack.charge = clamp(g.pack.charge + 45);
      g.p.stamina = clamp(g.p.stamina - 25);
      g.p.hunger = clamp(g.p.hunger + 5);
    }
    g.trip.record(
      g,
      "fix-" + event,
      event === "拍門"
        ? "用舊櫃子頂住了門。牠們終於肯趴下了。"
        : "手搖發電機還能轉，樓道有光了。",
    );
  }
  supplies(g: Game) {
    if (!this.atBase(g) || this.grade(g) !== 3 || this.state.delivery >= g.date)
      return;
    this.state.delivery = g.date;
    for (const i of [0, 3, 5, 6]) g.story.storage[i]++;
    g.say("街坊留下飼料、水與飯糰，已收進櫃裡。");
  }
  call(g: Game) {
    if (
      !this.atBase(g) ||
      !this.has("radio") ||
      this.state.alerted ||
      !g.trip.has("camp")
    )
      return;
    this.state.alerted = true;
    g.trip.record(
      g,
      "radio-rescue",
      "街坊照著電台裡的敲門暗號穿過封鎖線。兩戶人家趕在起霧之前找到了營地。",
    );
  }
  tend(g: Game) {
    const gentle = g.trip.has("plan-4-0");
    if (!gentle && !this.has("clinic") && !this.has("beds")) return;
    for (const a of g.story.sheltered(g)) {
      if (gentle) a.fear = clamp(a.fear - 5);
      if (this.has("clinic") && a.hunger < 80) a.hp = clamp(a.hp + 3);
      if (this.has("beds")) {
        a.fear = clamp(a.fear - 12);
        a.energy = clamp(a.energy + 7);
      }
    }
  }
}
