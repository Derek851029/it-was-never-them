import type { Game } from "./index";
import { distance, random } from "../shared";

export const leads = [
  {
    places: ["公園", "寵物店"],
    label: "播送時間",
    options: ["清晨", "深夜"],
    texts: ["保全在日出前換班。", "熄燈後店員才開機。"],
  },
  {
    places: ["廢屋", "超市"],
    label: "天線",
    options: ["屋頂", "地下"],
    texts: ["線纜從頂樓垂下，地下室已積水。", "地窖的接頭還熱，樓頂只有斷線。"],
  },
  {
    places: ["工廠", "停車場"],
    label: "迴路",
    options: ["白線", "紅線"],
    texts: ["紅色那條早就拆除了。", "白色迴路早已燒斷。"],
  },
];
const sources: Record<string, string> = {
  公園: "樹上的喇叭在學狗叫。底座刻著排班表。",
  寵物店: "店員把第一次異響記在交班簿裡。",
  廢屋: "窗邊有一張潮濕的配線圖。",
  超市: "櫃檯後貼著街坊共用天線的維修單。",
  工廠: "試驗報告提到仿聲會讓組織生長。",
  停車場: "工程車留下的工單寄往港口倉庫。",
};
export function leadFor(kind: string) {
  return leads.findIndex((c) => c.places.includes(kind));
}
export class Relay {
  readonly code: number[];
  selection = [-1, -1, -1];
  feedback = "";
  traced = false;
  records = new Set<string>();
  constructor(seed: number) {
    const roll = random(Math.imul(seed, 0x45d9f3b) ^ 0x4bc3461);
    this.code = leads.map(() => Math.floor(roll() * 2));
  }
  get missing() {
    return leads.find((l) => !l.places.some((p) => this.records.has(p)));
  }
  detail(kind: string) {
    const i = leadFor(kind);
    return sources[kind] + leads[i].texts[this.code[i]];
  }
  sample(g: Game, kind: string) {
    const i = leadFor(kind);
    if (i < 0) return false;
    const found = leads[i].places.find((k) => this.records.has(k));
    if (!found) {
      this.records.add(kind);
      g.trip.sample(g, i, leads[i].label);
    }
    g.say((found ? "相同頻段 · " : "已錄下 · ") + this.detail(kind));
    return true;
  }
  trace(g: Game) {
    if (this.traced || g.story.level < 2) return false;
    const threat = g.near.find(
      (a) =>
        a.stage === "Transformed" &&
        distance(g.p, a) < 5.6 &&
        g.clear(a, g.p) &&
        Math.cos(Math.atan2(a.x - g.p.x, a.z - g.p.z) - g.p.yaw) > 0.62,
    );
    if (!threat) return false;
    this.traced = true;
    g.trip.complete(g, "evidence");
    g.say("接收器已鎖定叫聲。可以從倉庫反向消音，快撤離！");
    return true;
  }
  choose(g: Game, i: number, n: number) {
    if (g.panel !== "發射機" || !leads[i]?.options[n]) return;
    this.selection[i] = n;
    this.feedback = "";
  }
  cut(g: Game) {
    if (
      g.end ||
      g.panel !== "發射機" ||
      g.room?.kind !== "倉庫" ||
      !g.story.ready(g)
    )
      return;
    const wrong = this.code.findIndex((bit, i) => this.selection[i] !== bit);
    if (wrong >= 0) {
      this.feedback = this.selection.includes(-1)
        ? "三個開關都要設定。"
        : "保險絲跳脫，再核對「" + leads[wrong].label + "」的紀錄。";
      return;
    }
    if (g.trip.chapter) {
      g.panel = "最後的選擇";
      return;
    }
    g.panel = "";
    g.trip.complete(g, "transmit");
    g.end = "天亮以前";
  }
}
